import { describe, expect, it } from "vitest";
import { evaluateFirmwareGate, matchFirmwareValue } from "../../../src/utils/firmware-gate.js";
import { FirmwareCaptureMissingError } from "../../../src/errors.js";

describe("firmware-gate", () => {
  it("matches prefix, exact and regex semver", () => {
    expect(matchFirmwareValue("k5_2.01.23", { prefix: "k5_2.01." })).toBe(true);
    expect(matchFirmwareValue("k5_2.01.23", { exact: ["k5_2.01.23"] })).toBe(true);
    expect(matchFirmwareValue("F4HWN v7.0.0", { regex: "F4HWN v(?<version>\\d+\\.\\d+\\.\\d+)", semver: ">=7.0.0 <7.1.0" })).toBe(true);
    expect(matchFirmwareValue("F4HWN v7.1.0", { regex: "F4HWN v(?<version>\\d+\\.\\d+\\.\\d+)", semver: ">=7.0.0 <7.1.0" })).toBe(false);
  });

  it("warns on read mismatch by default", () => {
    const result = evaluateFirmwareGate(
      { variable: "firmwareVersion", label: "Stock", match: { prefix: "k5_2.01." } },
      { firmwareVersion: "EGZUMER v0.22" },
      "readMemory",
    );
    expect(result.matched).toBe(false);
    expect(result.action).toBe("warn");
  });

  it("refuses write mismatch regardless of read policy", () => {
    const result = evaluateFirmwareGate(
      { variable: "firmwareVersion", label: "Stock", match: { prefix: "k5_2.01." }, onMismatch: { read: "allow" } },
      { firmwareVersion: "EGZUMER v0.22" },
      "writeMemory",
    );
    expect(result).toEqual({ matched: false, action: "refuse", value: "EGZUMER v0.22" });
  });

  it("requires a captured variable", () => {
    expect(() =>
      evaluateFirmwareGate({ variable: "firmwareVersion", label: "Stock", match: { prefix: "k5_" } }, {}, "readMemory"),
    ).toThrow(FirmwareCaptureMissingError);
  });
});