import type { ProtocolContext } from "../protocol-context.js";
import type { RadioByteToken, RadioExpect, RadioMemorySegment, RadioProtocolStep, RadioWriteVerify } from "@springfield/ham-radio-api";
import { throwIfProtocolCancelled } from "../utils/cancel-guard.js";
import { extractDataFromResponse, executeExchange } from "../utils/step-utils.js";
import { isWriteStep } from "../utils/step-guards.js";
import { advanceProgress } from "../utils/progress-utils.js";
import { bufferOffsetForRadioAddress, isChunkSkipped, wait, writeLoopOptions } from "../utils/write-chunks.js";
import { stepUsesFraming } from "../utils/framing-context.js";
import { WriteVerifyError } from "../errors.js";
import { StepExecutor } from "./base.js";

export class WriteExecutor implements StepExecutor {
  canExecute(step: RadioProtocolStep): boolean {
    return isWriteStep(step);
  }

  async execute(step: RadioProtocolStep, context: ProtocolContext): Promise<void> {
    if (!isWriteStep(step)) {
      throw new Error("WriteExecutor received a non-write step");
    }

    const { expect, segments: segmentNames, send, timeout, retry, verify } = step.write;
    const { chunkSize, delay, skip } = writeLoopOptions(step.write);
    const framed = stepUsesFraming(step, context);

    if (step.description) {
      context.logger.debug(step.description);
    }

    if (!context.memoryBuffer) {
      throw new Error("No write data buffer provided in context");
    }

    for (const segmentName of segmentNames) {
      throwIfProtocolCancelled(context, "Radio write was cancelled");

      const segmentConfig = context.memoryConfig.segments[segmentName];
      if (!segmentConfig) {
        throw new Error(`Segment '${segmentName}' not found in memory config`);
      }

      context.currentSegment = {
        config: segmentConfig,
        currentAddress: segmentConfig.startAddress,
        name: segmentName,
      };

      await this.writeSegmentData({
        chunkSize: chunkSize ?? context.memoryConfig.chunkSize,
        context,
        delay: delay ?? 0,
        expect,
        framed,
        retry,
        segmentConfig,
        send,
        skip,
        timeout,
        verify,
      });
    }
  }

  private async writeSegmentData(params: {
    chunkSize: number;
    context: ProtocolContext;
    delay: number;
    expect: RadioExpect;
    framed?: boolean;
    retry?: import("@springfield/ham-radio-api").RadioRetry;
    segmentConfig: RadioMemorySegment;
    send: RadioByteToken[];
    skip?: RadioMemorySegment[];
    timeout?: number;
    verify?: RadioWriteVerify;
  }): Promise<void> {
    const { endAddress, startAddress } = params.segmentConfig;
    const buffer = params.context.memoryBuffer;

    for (let address = startAddress; address <= endAddress; address += params.chunkSize) {
      throwIfProtocolCancelled(params.context, "Radio write was cancelled");

      const remaining = endAddress - address + 1;
      const thisChunk = Math.min(params.chunkSize, remaining);
      const chunkEnd = address + thisChunk - 1;

      if (isChunkSkipped(address, chunkEnd, params.skip)) {
        continue;
      }

      params.context.currentSegment!.currentAddress = address;
      params.context.variables.set("chunkLength", thisChunk);

      const offset = bufferOffsetForRadioAddress(address, params.context.memoryConfig, buffer.length);
      const chunkData = buffer.slice(offset, offset + thisChunk);

      if (chunkData.length !== thisChunk) {
        throw new RangeError(
          `WriteExecutor: buffer too short for address 0x${address.toString(16)}. need=${thisChunk}, have=${chunkData.length}, offset=${offset}, buffer=${buffer.length}`,
        );
      }

      params.context.variables.set("segment.data", chunkData);

      await executeExchange(
        { expect: params.expect, send: params.send, timeout: params.timeout, retry: params.retry, framed: params.framed },
        params.context,
      );

      await this.verifyChunkIfEnabled(params, address, chunkData);
      await wait(params.delay);
      advanceProgress(params.context);
    }
  }

  private async verifyChunkIfEnabled(
    params: {
      context: ProtocolContext;
      verify?: RadioWriteVerify;
      framed?: boolean;
      retry?: import("@springfield/ham-radio-api").RadioRetry;
    },
    address: number,
    chunkData: Uint8Array,
  ): Promise<void> {
    const verify = params.verify;
    if (!verify) {
      return;
    }

    if (params.context.verifyEnabled === false) {
      return;
    }

    await executeExchange(
      {
        send: verify.send,
        expect: verify.expect,
        timeout: verify.timeout,
        framed: params.framed,
        retry: params.retry,
      },
      params.context,
    );

    const received = params.context.variables.get("lastReceivedData");
    const readBack = extractDataFromResponse(received, verify.expect, params.context);

    if (readBack.length !== chunkData.length || !readBack.every((byte, index) => byte === chunkData[index])) {
      throw new WriteVerifyError(address, `Write verify failed at address 0x${address.toString(16)}`);
    }

    params.context.chunksVerified = (params.context.chunksVerified ?? 0) + 1;
    if (params.context.sessionInfo) {
      params.context.sessionInfo.verify = {
        enabled: true,
        chunksVerified: params.context.chunksVerified,
      };
    }
  }
}