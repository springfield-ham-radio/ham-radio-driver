import { describe, expect, it, vi } from "vitest";
import { RadioModelId, type Radio, type RadioProtocolStep } from "@springfield/ham-radio-api";
import type { ProtocolContext } from "../../../src/protocol-context.js";
import { FirmwareMismatchError } from "../../../src/errors.js";
import { formatFirmwareRefusalMessage, runFirmwareGateIfNeeded } from "../../../src/utils/memory-gate.js";

describe("firmware refusal message", () => {
  it("formats the default message with label and value", () => {
    expect(formatFirmwareRefusalMessage(undefined, "Stock 2.01.x", "k5_9.99.0")).toBe(
      "Unsupported firmware: expected Stock 2.01.x, radio reports k5_9.99.0.",
    );
  });

  it("replaces every placeholder in a custom template", () => {
    const message = formatFirmwareRefusalMessage(
      "Radio {value} is not {label}; again {value}.",
      "Stock",
      "v1",
    );
    expect(message).toBe("Radio v1 is not Stock; again v1.");
  });

  it("throws the default refusal text from the gate", () => {
    const steps: RadioProtocolStep[] = [
      {
        write: {
          segments: ["eeprom"],
          send: ["0x1D"],
          expect: ["0x1E"],
        },
      },
    ];
    const radio: Radio = {
      id: { model: RadioModelId("msg-test"), name: "T", manufacturer: "Q" },
      version: "1.0.0",
      description: "test",
      settingsSchema: { model: RadioModelId("msg-test"), settingsSchema: {}, channelSchema: {} },
      serialConfig: { baudRate: 38400, dataBits: 8, stopBits: 1, parity: "none" },
      memoryConfig: {
        chunkSize: 8,
        addressSize: 2,
        addressEndianness: "little",
        segments: { eeprom: { startAddress: 0, endAddress: 7 } },
      },
      readMemory: [],
      writeMemory: steps,
      firmware: {
        variable: "firmwareVersion",
        label: "Quansheng stock firmware 2.01.x",
        match: { prefix: "k5_2.01." },
      },
    };
    const context: ProtocolContext = {
      bufferOffset: 0,
      logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
      memoryBuffer: new Uint8Array(8),
      memoryConfig: radio.memoryConfig,
      port: {} as ProtocolContext["port"],
      progressIndicator: { isCanceled: false, setValue: vi.fn() },
      variables: new Map([["var.firmwareVersion", "EGZUMER v0.22"]]),
      pendingOperation: "writeMemory",
      sessionInfo: { operation: "writeMemory", completed: false, extracts: { firmwareVersion: "EGZUMER v0.22" } },
    };

    expect(() => runFirmwareGateIfNeeded(radio, steps, 0, context)).toThrow(FirmwareMismatchError);
    try {
      runFirmwareGateIfNeeded(radio, steps, 0, context);
    } catch (error) {
      expect(error).toBeInstanceOf(FirmwareMismatchError);
      expect((error as FirmwareMismatchError).message).toBe(
        "Unsupported firmware: expected Quansheng stock firmware 2.01.x, radio reports EGZUMER v0.22.",
      );
    }
  });
});