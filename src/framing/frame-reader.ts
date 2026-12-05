import type { ProtocolContext } from "../protocol-context.js";
import { CleanupBudgetExceededError } from "../utils/cleanup-budget-error.js";
import { getPortReceiveState } from "../utils/port-receive-residue.js";
import type { DecodedFrame, FrameDecoder } from "./frame-codec.js";

type FrameReadHandle = {
  promise: Promise<DecodedFrame>;
  cancel: () => void;
  release: () => void;
};

const asDataListenerTarget = (port: ProtocolContext["port"]): {
  on: (event: string, listener: (data: Buffer) => void) => void;
  off: (event: string, listener: (data: Buffer) => void) => void;
} => {
  const candidate = port as unknown as {
    on?: (event: string, listener: (data: Buffer) => void) => void;
    off?: (event: string, listener: (data: Buffer) => void) => void;
    addListener?: (event: string, listener: (data: Buffer) => void) => void;
    removeListener?: (event: string, listener: (data: Buffer) => void) => void;
  };

  const on = candidate.on ?? candidate.addListener;
  const off = candidate.off ?? candidate.removeListener;

  if (on === undefined || off === undefined) {
    throw new Error("Serial port does not support data event listeners");
  }

  return { on, off };
};

export const readFrameWithResidue = (
  context: ProtocolContext,
  decoder: FrameDecoder & { noteSentFrame?(frame: Uint8Array): void },
  timeoutMs: number,
  description: string | undefined,
  deadlineAt: number | undefined,
): FrameReadHandle => {
  const state = getPortReceiveState(context);

  if (state.fixedRead !== null) {
    throw new Error("Concurrent fixed-length reads are not supported");
  }

  let settled = false;
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  let rejectRead: (error: Error) => void = () => undefined;
  let resolveRead: (value: DecodedFrame) => void = () => undefined;
  const { on, off } = asDataListenerTarget(context.port);
  decoder.reset();

  const detach = (): void => {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
      timeoutId = undefined;
    }

    try {
      off.call(context.port, "data", onData);
    } catch {
      // Port may already be closed.
    }
  };

  const finish = (error?: Error, frame?: DecodedFrame): void => {
    if (settled) {
      return;
    }

    settled = true;
    detach();

    if (error) {
      rejectRead(error);
      return;
    }

    resolveRead(frame!);
  };

  const processBytes = (bytes: Uint8Array): void => {
    const pushed = decoder.push(bytes);
    if (pushed.error) {
      finish(pushed.error);
      return;
    }

    if (pushed.frames[0]) {
      finish(undefined, pushed.frames[0]);
    }
  };

  const onData = (data: Buffer | Uint8Array): void => {
    processBytes(new Uint8Array(data));
  };

  const promise = new Promise<DecodedFrame>((resolve, reject) => {
    resolveRead = resolve;
    rejectRead = reject;

    timeoutId = setTimeout(() => {
      if (deadlineAt !== undefined && Date.now() >= deadlineAt) {
        finish(new CleanupBudgetExceededError());
        return;
      }

      finish(new Error(`Timeout waiting for response: ${description || "operation"}`));
    }, timeoutMs);

    if (state.residue.length > 0) {
      processBytes(new Uint8Array(state.residue));
      state.residue = new Uint8Array(0);
    }

    on.call(context.port, "data", onData);
  });

  return {
    promise,
    cancel: () => {
      finish(new Error("Read cancelled"));
    },
    release: () => {
      if (!settled) {
        settled = true;
        detach();
      }
    },
  };
};

export const clearReceiveResidue = (context: ProtocolContext): void => {
  const state = getPortReceiveState(context);
  state.residue = new Uint8Array(0);
};