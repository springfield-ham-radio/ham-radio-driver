import type { Radio, RadioProtocolStep } from "@springfield/ham-radio-api";
import type { ProtocolContext } from "../protocol-context.js";
import { FirmwareMismatchError } from "../errors.js";
import { evaluateFirmwareGate } from "./firmware-gate.js";
import { findFirstMemoryStepIndex } from "./ensure-session.js";

const DEFAULT_FIRMWARE_REFUSAL_MESSAGE = "Unsupported firmware: expected {label}, radio reports {value}.";

export const formatFirmwareRefusalMessage = (
  template: string | undefined,
  label: string,
  value: string | undefined,
): string => {
  const resolved = template ?? DEFAULT_FIRMWARE_REFUSAL_MESSAGE;
  const reported = value ?? "(unknown)";
  return resolved.replace(/\{(label|value)\}/g, (_match, name: string) => (name === "label" ? label : reported));
};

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
    const message = formatFirmwareRefusalMessage(radio.firmware.message, radio.firmware.label, result.value);
    throw new FirmwareMismatchError(message, result.value, radio.firmware.label);
  }
};