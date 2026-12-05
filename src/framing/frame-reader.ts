import type { ProtocolContext } from "../protocol-context.js";
import { CleanupBudgetExceededError } from "../utils/cleanup-budget-error.js";
import { ensurePortReceiveTap, getPortReceiveState } from "../utils/port-receive-residue.js";
import type { DecodedFrame, FrameDecoder } from "@springfield/ham-radio-utils";

type FrameReadHandle = {
  promise: Promise<DecodedFrame>;
  cancel: () => void;
  release: () => void;
};

const appendReceiveBytes = (left: Uint8Array, right: Uint8Array): Uint8Array => {
  if (left.length === 0) {
    return new Uint8Array(right);
  }

  if (right.length === 0) {
    return left;
  }

  const out = new Uint8Array(left.length + right.length);
  out.set(left);
  out.set(right, left.length);
  return out;
};

export const readFrameWithResidue = (
  context: ProtocolContext,
  decoder: FrameDecoder & { noteSentFrame?(frame: Uint8Array): void },
  timeoutMs: number,
  description: string | undefined,
  deadlineAt: number | undefined,
): FrameReadHandle => {
  ensurePortReceiveTap(context);
  const state = getPortReceiveState(context);

  if (state.fixedRead !== null) {
    throw new Error("Concurrent reads are not supported");
  }

  let settled = false;
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  let rejectRead: (error: Error) => void = () => undefined;
  let resolveRead: (value: DecodedFrame) => void = () => undefined;

  const detach = (): void => {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
      timeoutId = undefined;
    }
  };

  const finishActiveRead = (): void => {
    state.fixedRead = null;
  };

  const returnDecoderPending = (): void => {
    state.residue = appendReceiveBytes(state.residue, decoder.takePendingBytes());
  };

  const fail = (error: Error): void => {
    if (settled) {
      return;
    }

    settled = true;
    detach();
    returnDecoderPending();
    finishActiveRead();
    rejectRead(error);
  };

  const succeed = (frame: DecodedFrame): void => {
    if (settled) {
      return;
    }

    settled = true;
    detach();
    returnDecoderPending();
    finishActiveRead();
    resolveRead(frame);
  };

  decoder.reset();

  const feed = (bytes: Uint8Array): void => {
    const pushed = decoder.push(bytes);
    if (pushed.error) {
      fail(pushed.error);
      return;
    }

    if (pushed.frames[0]) {
      succeed(pushed.frames[0]);
    }
  };

  const handleData = (data: Buffer): void => {
    feed(new Uint8Array(data));
  };

  state.fixedRead = { handleData };

  const promise = new Promise<DecodedFrame>((resolve, reject) => {
    resolveRead = resolve;
    rejectRead = reject;

    timeoutId = setTimeout(() => {
      if (deadlineAt !== undefined && Date.now() >= deadlineAt) {
        fail(new CleanupBudgetExceededError());
        return;
      }

      fail(new Error(`Timeout waiting for response: ${description || "operation"}`));
    }, timeoutMs);

    if (state.residue.length > 0) {
      const initial = state.residue;
      state.residue = new Uint8Array(0);
      feed(initial);
    }
  });

  return {
    promise,
    cancel: () => {
      fail(new Error("Read cancelled"));
    },
    release: () => {
      if (settled) {
        return;
      }

      settled = true;
      detach();
      returnDecoderPending();
      finishActiveRead();
    },
  };
};

export const clearReceiveResidue = (context: ProtocolContext): void => {
  const state = getPortReceiveState(context);
  state.residue = new Uint8Array(0);
};