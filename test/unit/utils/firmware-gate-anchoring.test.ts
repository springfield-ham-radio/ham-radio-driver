import { describe, expect, it } from "vitest";
import { evaluateFirmwareGate, matchFirmwareValue } from "../../../src/utils/firmware-gate.js";

describe("firmware-gate regex anchoring", () => {
  it("does not match when the pattern only appears inside a longer value", () => {
    expect(matchFirmwareValue("xxk5_2.01.1yy", { regex: "k5_2\\.01\\." })).toBe(false);
  });

  it("matches when the whole value fits the pattern", () => {
    expect(matchFirmwareValue("k5_2.01.31", { regex: "k5_2\\.01\\.\\d+" })).toBe(true);
  });

  it("rejects alternation that would match a prefix without end anchor", () => {
    expect(matchFirmwareValue("ab", { regex: "a|b" })).toBe(false);
  });

  it("allows explicit anchors in the author regex", () => {
    expect(matchFirmwareValue("k5_2.01.31", { regex: "^k5_.*$" })).toBe(true);
  });

  it("refuses write when regex only partially matches", () => {
    const result = evaluateFirmwareGate(
      { variable: "firmwareVersion", label: "Stock", match: { regex: "k5_2\\.01\\." } },
      { firmwareVersion: "xxk5_2.01.1yy" },
      "writeMemory",
    );
    expect(result.matched).toBe(false);
    expect(result.action).toBe("refuse");
  });
});