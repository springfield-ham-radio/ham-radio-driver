import type { Radio, RadioProtocolStep } from "@springfield/ham-radio-api";
import type { ProtocolContext } from "../protocol-context.js";
import { evaluateFirmwareGate } from "./firmware-gate.js";
import { findFirstMemoryStepIndex } from "./ensure-session.js";

export const runFirmwareGateIfNeeded = (
  radio: Radio,
  steps: RadioProtocolStep[],
  stepIndex: number,
  context: ProtocolContext,
): void => {
  if (!radio.firmware) {
    return;
  }

  const firstMemory = findFirstMemoryStepIndex(steps);
  if (firstMemory !== stepIndex) {
    return;
  }

  const operation = context.pendingOperation ?? context.sessionInfo?.operation ?? "readMemory";
  const captures: Record<string, unknown> = { ...context.sessionInfo?.extracts };
  const variableValue = context.variables.get(`var.${radio.firmware.variable}`);
  if (variableValue !== undefined) {
    captures[radio.firmware.variable] = variableValue;
  }

  const result = evaluateFirmwareGate(radio.firmware, captures, operation);

  context.sessionInfo = {
    ...context.sessionInfo!,
    firmware: {
      variable: radio.firmware.variable,
      value: result.value,
      label: radio.firmware.label,
      matched: result.matched,
      action: result.matched ? "pass" : result.action,
    },
  };
};