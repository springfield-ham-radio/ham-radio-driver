import { describe, expect, it } from "vitest";
import { formatFirmwareRefusalMessage } from "../../../src/utils/memory-gate.js";

describe("firmware refusal message inserts values literally", () => {
  it("keeps replacement patterns in the reported value", () => {
    expect(formatFirmwareRefusalMessage(undefined, "Stock 2.01.x", "fw$&1")).toBe("Unsupported firmware: expected Stock 2.01.x, radio reports fw$&1.");
  });

  it("keeps replacement patterns in the label", () => {
    expect(formatFirmwareRefusalMessage(undefined, "Stock $' build", "x")).toBe("Unsupported firmware: expected Stock $' build, radio reports x.");
  });

  it("does not substitute a placeholder that appears in the reported value", () => {
    expect(formatFirmwareRefusalMessage(undefined, "Stock", "odd{label}fw")).toBe("Unsupported firmware: expected Stock, radio reports odd{label}fw.");
  });

  it("returns a custom message with no placeholders unchanged", () => {
    expect(formatFirmwareRefusalMessage("Writes are disabled on this firmware.", "Stock", "x")).toBe("Writes are disabled on this firmware.");
  });

  it("reports an unknown value when the variable is missing", () => {
    expect(formatFirmwareRefusalMessage("{label} / {value}", "Stock", undefined)).toBe("Stock / (unknown)");
  });
});
