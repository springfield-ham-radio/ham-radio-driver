import { EventEmitter } from "events";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RadioModelId, type Radio } from "@springfield/ham-radio-api";
import { ProtocolInterpreter } from "../../../src/protocol-interpreter.js";
import type { ProtocolContext } from "../../../src/protocol-context.js";
import { ReadOnlyDriverError, KnownFailureReplyError } from "../../../src/errors.js";
import { FakeQuanshengRadio, quanshengFraming } from "../../utils/fake-quansheng-radio.js";
import { createSessionTokenBytes } from "../../../src/utils/session.js";

function createQuanshengConfig(overrides: Partial<Radio> = {}): Radio {
  return {
    id: {
      model: RadioModelId("quansheng-uvk5-stock"),
      name: "Quansheng UV-K5 (stock firmware)",
      manufacturer: "Quansheng",
      family: "quansheng-uvk5",
    },
    version: "1.0.0",
    description: "test config",
    settingsSchema: {
      model: RadioModelId("quansheng-uvk5-stock"),
      settingsSchema: {},
      channelSchema: {},
    },
    serialConfig: { baudRate: 38400, dataBits: 8, stopBits: 1, parity: "none" },
    framing: quanshengFraming,
    session: { token: { length: 4, value: "random" }, idleTimeoutMs: 6000 },
    firmware: {
      variable: "firmwareVersion",
      label: "Quansheng stock firmware 2.01.x",
      match: { prefix: "k5_2.01." },
      onMismatch: { write: "refuse", read: "warn" },
    },
    memoryConfig: {
      chunkSize: 128,
      addressSize: 2,
      addressEndianness: "little",
      segments: {
        eeprom: { startAddress: 0, endAddress: 511 },
      },
      protect: [
        { startAddress: 3888, endAddress: 3903, reason: "AES key" },
        { startAddress: 7424, endAddress: 8191, reason: "calibration" },
      ],
    },
    readMemory: [
      {
        send: ["0x14", "0x05", "0x04", "0x00", "$session"],
        expect: { prefix: ["0x15", "0x05"] },
        extract: { firmwareVersion: { offset: 4, length: 16, type: "ascii", trim: "nul" } },
        failWhen: [{ prefix: ["0x18", "0x05"], message: "bootloader" }],
        retry: { attempts: 2, delayMs: 1, on: ["timeout"] },
        timeout: 1000,
      },
      {
        read: {
          segments: ["eeprom"],
          send: ["0x1B", "0x05", "0x08", "0x00", "$address", "$length", "0x00", "$session"],
          expect: ["0x1C", "0x05", "$length:u16le+4", "$address", "$length", "0x00", "$data"],
          timeout: 1000,
        },
      },
    ],
    writeMemory: [],
    ...overrides,
  };
}

function createLinkedPort(fake: FakeQuanshengRadio) {
  const writes: Uint8Array[] = [];
  const emitter = new EventEmitter();
  const port = Object.assign(emitter, {
    isOpen: true,
    write: (data: Uint8Array, callback?: (error?: Error | null) => void) => {
      const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
      writes.push(bytes);
      void fake.handleWire(bytes, (reply) => {
        emitter.emit("data", Buffer.from(reply));
      });
      callback?.();
    },
    update: async () => undefined,
    pipe: () => new EventEmitter(),
  });

  return { port, writes };
}

function createContext(port: ReturnType<typeof createLinkedPort>["port"], memorySize: number): ProtocolContext {
  return {
    bufferOffset: 0,
    logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
    memoryBuffer: new Uint8Array(memorySize),
    memoryConfig: createQuanshengConfig().memoryConfig,
    port: port as ProtocolContext["port"],
    progressIndicator: { isCanceled: false, setValue: vi.fn() },
    variables: new Map(),
    pendingOperation: "readMemory",
  };
}

describe("quansheng/transcripts", () => {
  let fake: FakeQuanshengRadio;

  beforeEach(() => {
    fake = new FakeQuanshengRadio(512);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("reads EEPROM through hello + chunked read", async () => {
    const { port } = createLinkedPort(fake);
    const context = createContext(port, 512);
    context.sessionToken = createSessionTokenBytes({ token: { length: 4, value: ["0x6A", "0x39", "0x57", "0x64"] } }, () =>
      Uint8Array.from([0x6a, 0x39, 0x57, 0x64]),
    );

    const interpreter = new ProtocolInterpreter(context);
    await interpreter.executeProtocol(createQuanshengConfig(), "readMemory", context.memoryBuffer);

    expect(context.memoryBuffer).toEqual(fake.eeprom);
    expect(context.sessionInfo?.firmware?.matched).toBe(true);
    expect(context.sessionInfo?.extracts.firmwareVersion).toBe("k5_2.01.23");
  });

  it("records firmware warn on mismatched read firmware", async () => {
    fake.firmwareVersion = "EGZUMER v0.22";
    const { port } = createLinkedPort(fake);
    const context = createContext(port, 512);
    context.sessionToken = Uint8Array.from([0x6a, 0x39, 0x57, 0x64]);

    const interpreter = new ProtocolInterpreter(context);
    await interpreter.executeProtocol(createQuanshengConfig(), "readMemory", context.memoryBuffer);

    expect(context.sessionInfo?.firmware?.matched).toBe(false);
    expect(context.sessionInfo?.firmware?.action).toBe("warn");
  });

  it("surfaces failWhen bootloader replies", async () => {
    fake.failWhenMode = true;
    const { port } = createLinkedPort(fake);
    const context = createContext(port, 512);
    context.sessionToken = Uint8Array.from([0x6a, 0x39, 0x57, 0x64]);

    const interpreter = new ProtocolInterpreter(context);
    await expect(interpreter.executeProtocol(createQuanshengConfig(), "readMemory", context.memoryBuffer)).rejects.toThrow(
      KnownFailureReplyError,
    );
  });

  it("refuses empty writeMemory", async () => {
    const { port } = createLinkedPort(fake);
    const context = createContext(port, 512);
    context.pendingOperation = "writeMemory";

    const interpreter = new ProtocolInterpreter(context);
    await expect(interpreter.executeProtocol(createQuanshengConfig(), "writeMemory", context.memoryBuffer)).rejects.toThrow(
      ReadOnlyDriverError,
    );
  });
});