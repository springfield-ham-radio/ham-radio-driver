import { EventEmitter } from "events";
import { describe, expect, it, vi } from "vitest";
import { RadioModelId, type Radio } from "@springfield/ham-radio-api";
import { ProtocolInterpreter } from "../../../src/protocol-interpreter.js";
import type { ProtocolContext } from "../../../src/protocol-context.js";
import { createFrameCodec } from "../../../src/framing/frame-codec.js";
import { matchFirmwareValue } from "../../../src/utils/firmware-gate.js";
import { FakeQuanshengRadio, quanshengFraming } from "../../utils/fake-quansheng-radio.js";

describe("firmware-gate semver normalisation", () => {
  it("matches k5_2.01.31 against >=2.1.0 <3.0.0 after normalising the capture", () => {
    expect(
      matchFirmwareValue("k5_2.01.31", {
        regex: "k5_(?<version>\\d+\\.\\d+\\.\\d+)",
        semver: ">=2.1.0 <3.0.0",
      }),
    ).toBe(true);
  });

  it("matches a two-part capture 2.01 against >=2.1.0", () => {
    expect(matchFirmwareValue("2.01", { regex: "(?<version>\\d+\\.\\d+)", semver: ">=2.1.0" })).toBe(true);
  });

  it("rejects prerelease captures", () => {
    expect(matchFirmwareValue("7.0.0-rc1", { regex: "(?<version>.+)", semver: ">=7.0.0" })).toBe(false);
  });

  it("rejects four-part numeric captures", () => {
    expect(matchFirmwareValue("1.2.3.4", { regex: "(?<version>[\\d.]+)", semver: ">=1.0.0" })).toBe(false);
  });

  it("rejects build-metadata suffixes", () => {
    expect(matchFirmwareValue("1.0.0+build", { regex: "(?<version>.+)", semver: ">=1.0.0" })).toBe(false);
  });

  it("allows writes end-to-end for k5_2.01.31 with a semver rule", async () => {
    const fake = new FakeQuanshengRadio(512, "k5_2.01.31");
    const emitter = new EventEmitter();
    const port = Object.assign(emitter, {
      isOpen: true,
      write: (data: Uint8Array, callback?: (error?: Error | null) => void) => {
        void fake.handleWire(data, (reply) => {
          emitter.emit("data", Buffer.from(reply));
        });
        callback?.();
      },
      update: async () => undefined,
      pipe: () => new EventEmitter(),
    });

    const context: ProtocolContext = {
      bufferOffset: 0,
      logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
      memoryBuffer: new Uint8Array(512).fill(1),
      memoryConfig: {
        chunkSize: 128,
        addressSize: 2,
        addressEndianness: "little",
        segments: { eeprom: { startAddress: 0, endAddress: 511 } },
      },
      port: port as ProtocolContext["port"],
      progressIndicator: { isCanceled: false, setValue: vi.fn() },
      variables: new Map(),
      pendingOperation: "writeMemory",
      sessionToken: Uint8Array.from([0x6a, 0x39, 0x57, 0x64]),
      frameCodec: createFrameCodec(quanshengFraming),
      frameDecoder: createFrameCodec(quanshengFraming).createDecoder(),
    };

    const radio: Radio = {
      id: { model: RadioModelId("semver-write-test"), name: "Test", manufacturer: "Q" },
      version: "1.0.0",
      description: "semver",
      settingsSchema: {
        model: RadioModelId("semver-write-test"),
        settingsSchema: {},
        channelSchema: {},
      },
      serialConfig: { baudRate: 38400, dataBits: 8, stopBits: 1, parity: "none" },
      framing: quanshengFraming,
      session: { token: { length: 4, value: "random" } },
      firmware: {
        variable: "firmwareVersion",
        label: "Stock 2.1.x",
        match: { regex: "k5_(?<version>\\d+\\.\\d+\\.\\d+)", semver: ">=2.1.0 <3.0.0" },
      },
      memoryConfig: context.memoryConfig,
      readMemory: [],
      writeMemory: [
        {
          send: ["0x14", "0x05", "0x04", "0x00", "$session"],
          expect: { prefix: ["0x15", "0x05"] },
          extract: { firmwareVersion: { offset: 4, length: 16, type: "ascii", trim: "nul" } },
          timeout: 1000,
        },
        {
          write: {
            segments: ["eeprom"],
            alignment: 8,
            send: ["0x1D", "0x05", "$length:u16le+8", "$address", "$length", "0x01", "$session", "$data"],
            expect: ["0x1E", "0x05", "0x02", "0x00", "$address"],
            timeout: 1000,
          },
        },
      ],
    };

    const interpreter = new ProtocolInterpreter(context);
    await interpreter.executeProtocol(radio, "writeMemory", context.memoryBuffer);

    expect(context.sessionInfo?.firmware?.matched).toBe(true);
    expect(context.sessionInfo?.extracts.firmwareVersion).toBe("k5_2.01.31");
  });
});