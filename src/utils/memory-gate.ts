import type { Radio, RadioProtocolStep } from "@springfield/ham-radio-api";
import type { ProtocolContext } from "../protocol-context.js";
import { FirmwareMismatchError } from "../errors.js";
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

  if (!result.matched && result.action === "warn") {
    context.logger.warn(
      `Firmware mismatch on read: detected "${result.value ?? "(unknown)"}", expected ${radio.firmware.label}`,
    );
  }

  if (!result.matched && result.action === "refuse") {
    const template = radio.firmware.message ?? `Firmware mismatch for ${radio.firmware.label}`;
    const message = template.replace("{value}", result.value ?? "(unknown)");
    throw new FirmwareMismatchError(message, result.value, radio.firmware.label);
  }
};