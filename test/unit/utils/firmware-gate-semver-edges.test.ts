import { describe, expect, it } from "vitest";
import type { RadioFirmwareRule } from "@springfield/ham-radio-api";
import { evaluateFirmwareGate, matchFirmwareValue } from "../../../src/utils/firmware-gate.js";

const anyCapture = (semver: string) => ({ regex: "(?<version>[\\s\\S]*)", semver });

describe("firmware-gate semver edge cases", () => {
  it.each([
    ["0", ">=0.0.0 <0.0.1"],
    ["00.1", ">=0.1.0 <0.1.1"],
    ["2", ">=2.0.0 <2.0.1"],
    ["007.08.009", ">=7.8.9 <7.8.10"],
  ])("normalises %j to the exact version", (capture, range) => {
    expect(matchFirmwareValue(capture, anyCapture(range))).toBe(true);
  });

  it.each(["1.2.3.4", "1.2.3-rc1", "1.2.3+b", "v1.2.3", "", "1..2", ".1", "1.", " 1.2.3", "1.2.3 ", "1.2.3\n", "99999999999999999"])(
    "treats %j as a mismatch",
    (capture) => {
      expect(matchFirmwareValue(capture, anyCapture(">=0.0.0"))).toBe(false);
    },
  );

  it("rejects a prerelease capture even when the range admits that prerelease", () => {
    expect(matchFirmwareValue("1.2.3-rc1", anyCapture(">=1.2.3-rc0"))).toBe(false);
  });
});

describe("firmware-gate semver mismatch actions", () => {
  const rule = (read?: "allow" | "warn" | "refuse"): RadioFirmwareRule => ({
    variable: "firmwareVersion",
    label: "Stock 2.1.x",
    match: { regex: "k5_(?<version>.+)", semver: ">=2.1.0 <3.0.0" },
    ...(read === undefined ? {} : { onMismatch: { read } }),
  });

  it.each(["k5_3.0.0", "k5_2.1.0-rc1", "k5_v2.1.0"])("refuses writes for %s", (value) => {
    expect(evaluateFirmwareGate(rule("allow"), { firmwareVersion: value }, "writeMemory")).toEqual({ action: "refuse", matched: false, value });
  });

  it.each([
    [undefined, "warn"],
    ["allow", "allow"],
    ["warn", "warn"],
    ["refuse", "refuse"],
  ] as const)("reads with onMismatch.read %s give %s", (read, action) => {
    expect(evaluateFirmwareGate(rule(read), { firmwareVersion: "k5_2.1.0-rc1" }, "readMemory")).toEqual({ action, matched: false, value: "k5_2.1.0-rc1" });
  });

  it("passes reads and writes for a matching normalised capture", () => {
    expect(evaluateFirmwareGate(rule("refuse"), { firmwareVersion: "k5_2.01.31" }, "readMemory").action).toBe("pass");
    expect(evaluateFirmwareGate(rule("refuse"), { firmwareVersion: "k5_2.01.31" }, "writeMemory").action).toBe("pass");
  });
});
