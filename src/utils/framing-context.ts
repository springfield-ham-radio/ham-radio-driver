import type { RadioExchange, RadioProtocolStep, RadioReadStep, RadioWriteStep } from "@springfield/ham-radio-api";
import type { ProtocolContext } from "../protocol-context.js";

export const stepUsesFraming = (step: RadioProtocolStep, context: ProtocolContext): boolean => {
  if (context.frameCodec === undefined) {
    return false;
  }

  if ("framed" in step && step.framed === false) {
    return false;
  }

  if ("read" in step && (step as RadioReadStep).read.framed === false) {
    return false;
  }

  if ("write" in step && (step as RadioWriteStep).write.framed === false) {
    return false;
  }

  return true;
};

export const exchangeUsesFraming = (config: Pick<RadioExchange, "framed"> | undefined, context: ProtocolContext): boolean => {
  if (context.frameCodec === undefined) {
    return false;
  }

  if (config?.framed === false) {
    return false;
  }

  return true;
};