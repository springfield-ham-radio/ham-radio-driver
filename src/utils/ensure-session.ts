import type { Radio, RadioProtocolStep } from "@springfield/ham-radio-api";
import type { ProtocolContext } from "../protocol-context.js";
import { createFrameCodec } from "@springfield/ham-radio-utils";
import { createSessionTokenBytes, defaultRandomBytes } from "./session.js";
import { isCatReadStep, isCatWriteStep, isReadStep, isWriteStep } from "./step-guards.js";

const isMemoryStep = (step: RadioProtocolStep): boolean => isReadStep(step) || isWriteStep(step) || isCatReadStep(step) || isCatWriteStep(step);

export const ensureSession = (
  context: ProtocolContext,
  radio: Radio,
  createToken: (session: NonNullable<Radio["session"]>) => Uint8Array = (session) => createSessionTokenBytes(session, defaultRandomBytes),
): void => {
  if (radio.framing && context.frameCodec === undefined) {
    context.frameCodec = createFrameCodec(radio.framing);
    context.frameDecoder = context.frameCodec.createDecoder();
  }

  if (radio.session && context.sessionToken === undefined) {
    context.sessionToken = createToken(radio.session);
    context.sessionIdleTimeoutMs = radio.session.idleTimeoutMs;
    context.lastAcceptedReplyAt = Date.now();
  }

  if (context.sessionInfo === undefined) {
    context.sessionInfo = {
      operation: context.pendingOperation ?? "readMemory",
      completed: false,
      extracts: {},
    };
  }
};

export const findFirstMemoryStepIndex = (steps: RadioProtocolStep[]): number => steps.findIndex((step) => isMemoryStep(step));