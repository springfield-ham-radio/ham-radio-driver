import type { ProtocolContext } from "../protocol-context.js";
import type { RadioByteToken, RadioExpect, RadioMemorySegment, RadioProtocolStep, RadioProtocolExchangeStep } from "@springfield/ham-radio-api";
import { throwIfProtocolCancelled } from "../utils/cancel-guard.js";
import { executeExchange, extractDataFromResponse } from "../utils/step-utils.js";
import { consumeResidueBytes, residueStartsWith } from "../utils/port-receive-residue.js";
import { inclusiveSegmentSize, isExpectBytes, isExpectPrefix, isExpectUntil, parseLiteralByte } from "../utils/token-utils.js";
import { isReadStep } from "../utils/step-guards.js";
import { advanceProgress } from "../utils/progress-utils.js";
import { readLoopOptions, wait } from "../utils/write-chunks.js";
import { stepUsesFraming } from "../utils/framing-context.js";
import { StepExecutor } from "./base.js";

interface ReadResume {
  prefixNext: boolean;
}

const isAckTimeout = (error: unknown): boolean => error instanceof Error && error.message.startsWith("Timeout waiting for response");

const readyByteValue = (ready: RadioByteToken): number | undefined => parseLiteralByte(ready);

const consumeReadyFromResidue = (context: ProtocolContext, ready: RadioByteToken): boolean => {
  const readyByte = readyByteValue(ready);

  if (readyByte === undefined) {
    return false;
  }

  if (!residueStartsWith(context, readyByte)) {
    return false;
  }

  consumeResidueBytes(context, 1);
  return true;
};

const shouldPrefixNextAfterAck = (context: ProtocolContext, ready?: RadioByteToken, ackExpectsReply?: boolean): boolean => {
  if (ready === undefined) {
    return false;
  }

  if (ackExpectsReply) {
    return false;
  }

  return !consumeReadyFromResidue(context, ready);
};

const withReadyPrefix = (ready: RadioByteToken, expect: RadioExpect): RadioExpect => {
  if (isExpectBytes(expect) || isExpectUntil(expect) || isExpectPrefix(expect)) {
    throw new Error("read.ready requires an expect token or token array");
  }

  if (Array.isArray(expect)) {
    return [ready, ...expect];
  }

  return [ready, expect];
};

export class ReadExecutor implements StepExecutor {
  canExecute(step: RadioProtocolStep): boolean {
    return isReadStep(step);
  }

  async execute(step: RadioProtocolStep, context: ProtocolContext): Promise<void> {
    if (!isReadStep(step)) {
      throw new Error("ReadExecutor received a non-read step");
    }

    const { ack, expect, segments: segmentNames, send, timeout, retry } = step.read;
    const { delay, ready } = readLoopOptions(step.read);
    const readResume: ReadResume = { prefixNext: false };

    if (step.description) {
      context.logger.debug(step.description);
    }

    if (!context.memoryBuffer) {
      throw new Error("Memory buffer not initialized in context");
    }

    if (typeof context.bufferOffset !== "number") {
      throw new Error(`Invalid bufferOffset: expected number, got ${typeof context.bufferOffset}`);
    }

    const allChunkLogs: Array<{
      segmentName: string;
      address: number;
      startSent: number[];
      startReceived: number[];
      endSent: number[];
      endReceived: number[];
    }> = [];

    for (const segmentName of segmentNames) {
      throwIfProtocolCancelled(context, "Radio read was cancelled");

      const segmentConfig = context.memoryConfig.segments[segmentName];
      if (!segmentConfig) {
        throw new Error(`Segment '${segmentName}' not found in memory config`);
      }

      context.currentSegment = {
        config: segmentConfig,
        currentAddress: segmentConfig.startAddress,
        name: segmentName,
      };

      const segmentData = await this.readSegmentData({
        ack,
        context,
        delay: delay ?? 0,
        expect,
        readResume,
        ready,
        segmentConfig,
        send,
        timeout,
        retry,
        framed: stepUsesFraming(step, context),
      });

      const segmentChunkLogs = context.variables.get("lastReadSegmentChunks") || [];
      allChunkLogs.push(...segmentChunkLogs.map((chunk: { address: number }) => ({ ...chunk, segmentName })));

      context.memoryBuffer.set(segmentData, context.bufferOffset);
      context.bufferOffset += segmentData.length;
    }

    context.variables.set("lastReadSegmentChunks", allChunkLogs);
  }

  private async readSegmentData(params: {
    ack?: RadioProtocolExchangeStep;
    context: ProtocolContext;
    delay: number;
    expect: RadioExpect;
    readResume: ReadResume;
    ready?: RadioByteToken;
    segmentConfig: RadioMemorySegment;
    send: RadioByteToken[];
    timeout?: number;
    retry?: import("@springfield/ham-radio-api").RadioRetry;
    framed?: boolean;
  }): Promise<Uint8Array> {
    const { endAddress, startAddress } = params.segmentConfig;
    const chunkSize = params.context.memoryConfig.chunkSize;
    const totalSize = inclusiveSegmentSize(startAddress, endAddress);
    const data = new Uint8Array(totalSize);
    let offset = 0;

    const chunkLogs: Array<{
      address: number;
      startSent: number[];
      startReceived: number[];
      endSent: number[];
      endReceived: number[];
    }> = [];

    for (let address = startAddress; address <= endAddress; ) {
      throwIfProtocolCancelled(params.context, "Radio read was cancelled");

      const remaining = endAddress - address + 1;
      const thisChunk = Math.min(chunkSize, remaining);
      params.context.currentSegment!.currentAddress = address;
      params.context.variables.set("chunkLength", thisChunk);

      let frameExpect = params.expect;

      if (params.readResume.prefixNext && params.ready !== undefined) {
        if (!consumeReadyFromResidue(params.context, params.ready)) {
          frameExpect = withReadyPrefix(params.ready, params.expect);
        }
      }

      params.readResume.prefixNext = false;

      await executeExchange(
        { expect: frameExpect, send: params.send, timeout: params.timeout, retry: params.retry, framed: params.framed },
        params.context,
      );
      const startSent = params.context.variables.get("lastSentData");
      const startReceived = params.context.variables.get("lastReceivedData");
      const chunkData = extractDataFromResponse(startReceived, frameExpect, params.context);

      if (offset + chunkData.length > data.length) {
        throw new RangeError(
          `ReadExecutor: Attempt to write beyond buffer bounds. address=${address}, offset=${offset}, chunkData.length=${chunkData.length}, data.length=${data.length}`,
        );
      }
      data.set(chunkData, offset);
      offset += chunkData.length;

      let endSent: number[] | undefined;
      let endReceived: number[] | undefined;
      if (params.ack) {
        const ackExpectsReply = params.ack.expect !== undefined;

        try {
          await executeExchange(
            {
              ...params.ack,
              retry: params.retry,
              framed: params.ack.framed !== undefined ? params.ack.framed : params.framed,
            },
            params.context,
          );
          endSent = params.context.variables.get("lastSentData");
          endReceived = params.context.variables.get("lastReceivedData");
          params.readResume.prefixNext = shouldPrefixNextAfterAck(params.context, params.ready, ackExpectsReply);
        } catch (error) {
          if (ackExpectsReply && params.ready !== undefined && isAckTimeout(error)) {
            endSent = params.context.variables.get("lastSentData");
            params.readResume.prefixNext = true;
          } else {
            throw error;
          }
        }
      }

      await wait(params.delay);

      chunkLogs.push({
        address,
        endReceived: Array.from(endReceived || []),
        endSent: Array.from(endSent || []),
        startReceived: Array.from(startReceived || []),
        startSent: Array.from(startSent || []),
      });

      advanceProgress(params.context);
      address += chunkData.length;
    }

    params.context.variables.set("lastReadSegmentChunks", chunkLogs);
    return data;
  }
}
