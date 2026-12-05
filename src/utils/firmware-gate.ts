import type { RadioFirmwareMatch, RadioFirmwareRule } from "@springfield/ham-radio-api";
import satisfies from "semver/functions/satisfies.js";
import valid from "semver/functions/valid.js";
import { FirmwareCaptureMissingError } from "../errors.js";

export type FirmwareGateResult =
  | { action: "pass"; matched: true; value?: string }
  | { action: "allow" | "warn" | "refuse"; matched: false; value?: string };

const asString = (value: unknown): string | undefined => {
  if (value === undefined || value === null) {
    return undefined;
  }

  if (typeof value === "string") {
    return value;
  }

  if (typeof value === "number") {
    return String(value);
  }

  if (Array.isArray(value)) {
    return value.map((entry) => entry.toString(16).padStart(2, "0")).join("");
  }

  return String(value);
};

const stripLeadingZeros = (part: string): string => part.replace(/^0+(?=\d)/, "") || "0";

export const normaliseVersionForSemver = (raw: string): string | undefined => {
  if (raw.includes("-") || raw.includes("+")) {
    return undefined;
  }

  const parts = raw.split(".");
  if (parts.length < 1 || parts.length > 3) {
    return undefined;
  }

  if (!parts.every((part) => /^\d+$/.test(part))) {
    return undefined;
  }

  const numeric = parts.map(stripLeadingZeros);
  while (numeric.length < 3) {
    numeric.push("0");
  }

  const normalised = numeric.join(".");
  return valid(normalised) ?? undefined;
};

export const matchFirmwareValue = (value: string, match: RadioFirmwareMatch): boolean => {
  if ("exact" in match) {
    return match.exact.includes(value);
  }

  if ("prefix" in match) {
    const prefixes = Array.isArray(match.prefix) ? match.prefix : [match.prefix];
    return prefixes.some((prefix) => value.startsWith(prefix));
  }

  const regex = new RegExp(`^(?:${match.regex})$`);
  const result = regex.exec(value);
  if (!result) {
    return false;
  }

  if (match.semver === undefined) {
    return true;
  }

  const version = result.groups?.version ?? result[1];
  if (version === undefined) {
    return false;
  }

  const normalised = normaliseVersionForSemver(version);
  if (normalised === undefined) {
    return false;
  }

  return satisfies(normalised, match.semver);
};

export const evaluateFirmwareGate = (
  rule: RadioFirmwareRule,
  captures: Record<string, unknown>,
  operation: "readMemory" | "writeMemory",
): FirmwareGateResult => {
  const raw = captures[rule.variable];
  if (raw === undefined) {
    throw new FirmwareCaptureMissingError(rule.variable);
  }

  const value = asString(raw);
  const matched = value !== undefined && matchFirmwareValue(value, rule.match);

  if (matched) {
    return { action: "pass", matched: true, value };
  }

  if (operation === "writeMemory") {
    return { action: "refuse", matched: false, value };
  }

  const readAction = rule.onMismatch?.read ?? "warn";
  return { action: readAction, matched: false, value };
};