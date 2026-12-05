import type { ProtocolContext } from "../protocol-context.js";
import type { RadioByteToken, RadioExpect, RadioFailWhen, RadioRetry } from "@springfield/ham-radio-api";
import { FrameDecodeError, ProgrammingModeIdleError } from "../errors.js";
import { throwIfProtocolCancelled } from "./cancel-guard.js";
import { SendReceiveOperation, type ExchangeConfig } from "./protocol-operations.js";
import { extractExpectData } from "./expect-matcher.js";
import { clearReceiveResidue } from "../framing/frame-reader.js";
import { wait } from "./write-chunks.js";

export const extractDataFromResponse = (data: Uint8Array, expect: RadioExpect, context: ProtocolContext): Uint8Array =>
  extractExpectData(data, expect, context);

const isTimeoutError = (error: unknown): boolean => error instanceof Error && error.message.includes("Timeout waiting for");

const isMismatchError = (error: unknown): boolean =>
  error instanceof FrameDecodeError ||
  (error instanceof Error &&
    (error.message.includes("Invalid response pattern") || error.message.includes("does not fill payload")));

const shouldRetry = (error: unknown, retry: RadioRetry | undefined): boolean => {
  if (!retry) {
    return false;
  }

  const reasons = retry.on ?? ["timeout", "mismatch"];
  if (reasons.includes("timeout") && isTimeoutError(error)) {
    return true;
  }

  if (reasons.includes("mismatch") && isMismatchError(error)) {
    return true;
  }

  return false;
};

const assertWithinIdleWindow = (context: ProtocolContext): void => {
  if (context.sessionIdleTimeoutMs === undefined || context.lastAcceptedReplyAt === undefined) {
    return;
  }

  if (Date.now() - context.lastAcceptedReplyAt > context.sessionIdleTimeoutMs) {
    throw new ProgrammingModeIdleError();
  }
};

const markAcceptedReply = (context: ProtocolContext): void => {
  context.lastAcceptedReplyAt = Date.now();
};

export const executeExchange = async (
  config: ExchangeConfig & { retry?: RadioRetry; failWhen?: RadioFailWhen[] },
  context: ProtocolContext,
): Promise<Uint8Array> => {
  const operation = new SendReceiveOperation();
  const attempts = config.retry?.attempts ?? 1;

  if (config.description) {
    context.logger.debug(config.description);
  }

  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    assertWithinIdleWindow(context);

    try {
      throwIfProtocolCancelled(context, "Protocol operation was cancelled");
      if (attempt > 1) {
        clearReceiveResidue(context);
        context.frameDecoder?.reset();
        if (config.retry?.delayMs) {
          await wait(config.retry.delayMs);
          throwIfProtocolCancelled(context, "Protocol operation was cancelled");
        }
      }

      const payload = await operation.execute(config, context);
      markAcceptedReply(context);
      return payload;
    } catch (error) {
      lastError = error;
      if (attempt >= attempts || !shouldRetry(error, config.retry)) {
        throw error;
      }
    }
  }

  throw lastError;
};

export const executeSendReceive = async (
  config: { send?: RadioByteToken[]; expect?: RadioExpect; timeout?: number; description?: string },
  context: ProtocolContext,
): Promise<Uint8Array> => executeExchange(config, context);