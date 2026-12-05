import { EventEmitter } from "events";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RadioModelId, type Radio } from "@springfield/ham-radio-api";
import { ProtocolInterpreter } from "../../../src/protocol-interpreter.js";
import type { ProtocolContext } from "../../../src/protocol-context.js";
import { FirmwareMismatchError, KnownFailureReplyError, ReadOnlyDriverError } from "../../../src/errors.js";
import { createFrameCodec } from "../../../src/framing/frame-codec.js";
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

function createWritableQuanshengConfig(): Radio {
  return createQuanshengConfig({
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
          verify: {
            send: ["0x1B", "0x05", "0x08", "0x00", "$address", "$length", "0x00", "$session"],
            expect: ["0x1C", "0x05", "$length:u16le+4", "$address", "$length", "0x00", "$data"],
            timeout: 1000,
          },
        },
      },
      { send: ["0xDD", "0x05", "0x00", "0x00"], timeout: 1000 },
    ],
    onError: { writeMemory: [{ send: ["0xDD", "0x05", "0x00", "0x00"] }] },
  });
}

const decodePayload = (wire: Uint8Array): number | undefined =>
  createFrameCodec({ ...quanshengFraming, decode: { ...quanshengFraming.decode, verifyChecksum: false } })
    .createDecoder()
    .push(wire).frames[0]?.payload[0];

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
    expect(context.logger.warn).toHaveBeenCalled();
  });

  it("writes EEPROM on stock firmware and reboots last", async () => {
    const { port, writes } = createLinkedPort(fake);
    const image = Uint8Array.from({ length: 512 }, (_, index) => (index * 3 + 7) & 0xff);
    const context = createContext(port, 512);
    context.sessionToken = Uint8Array.from([0x6a, 0x39, 0x57, 0x64]);
    context.pendingOperation = "writeMemory";

    const interpreter = new ProtocolInterpreter(context);
    await interpreter.executeProtocol(createWritableQuanshengConfig(), "writeMemory", image);

    expect(fake.eeprom).toEqual(image);
    expect(decodePayload(writes.at(-1)!)).toBe(0xdd);
    expect(writes.map((wire) => decodePayload(wire)).filter((opcode) => opcode === 0x1d)).toHaveLength(4);
    expect(context.sessionInfo?.verify).toEqual({ enabled: true, chunksVerified: 4 });
  });

  it("refuses a write before memory frames and records firmware info", async () => {
    fake.firmwareVersion = "EGZUMER v0.22";
    const { port, writes } = createLinkedPort(fake);
    const image = new Uint8Array(512).fill(9);
    const context = createContext(port, 512);
    context.sessionToken = Uint8Array.from([0x6a, 0x39, 0x57, 0x64]);
    context.pendingOperation = "writeMemory";

    const interpreter = new ProtocolInterpreter(context);
    await expect(interpreter.executeProtocol(createWritableQuanshengConfig(), "writeMemory", image)).rejects.toThrow(
      FirmwareMismatchError,
    );

    expect(writes.map((wire) => decodePayload(wire)).includes(0x1d)).toBe(false);
    expect(context.sessionInfo?.firmware).toEqual({
      variable: "firmwareVersion",
      value: "EGZUMER v0.22",
      label: "Quansheng stock firmware 2.01.x",
      matched: false,
      action: "refuse",
    });
  });

  it("retries a dropped hello before the read loop", async () => {
    fake.failHelloFirst = true;
    const { port, writes } = createLinkedPort(fake);
    const context = createContext(port, 512);
    context.sessionToken = Uint8Array.from([0x6a, 0x39, 0x57, 0x64]);

    const interpreter = new ProtocolInterpreter(context);
    await interpreter.executeProtocol(createQuanshengConfig(), "readMemory", context.memoryBuffer);

    expect(writes.map((wire) => decodePayload(wire)).filter((opcode) => opcode === 0x14)).toHaveLength(2);
    expect(context.memoryBuffer).toEqual(fake.eeprom);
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

  it("skips read-back verify frames when verify is disabled", async () => {
    const { port, writes } = createLinkedPort(fake);
    const image = new Uint8Array(512).fill(4);
    const context = createContext(port, 512);
    context.sessionToken = Uint8Array.from([0x6a, 0x39, 0x57, 0x64]);
    context.pendingOperation = "writeMemory";
    context.verifyEnabled = false;

    const interpreter = new ProtocolInterpreter(context);
    await interpreter.executeProtocol(createWritableQuanshengConfig(), "writeMemory", image);

    expect(writes.map((wire) => decodePayload(wire)).filter((opcode) => opcode === 0x1b)).toHaveLength(0);
    expect(context.sessionInfo?.verify).toBeUndefined();
  });

  it("stops at a corrupted verify read and runs onError", async () => {
    const orig = fake.handleWire.bind(fake);
    fake.handleWire = async (bytes, respond) => {
      await orig(bytes, respond);
      const frame = createFrameCodec({ ...quanshengFraming, decode: { verifyChecksum: false } }).createDecoder().push(bytes)
        .frames[0];
      const payload = frame?.payload;
      if (payload?.[0] === 0x1d) {
        const address = payload[4]! | (payload[5]! << 8);
        if (address === 128) {
          fake.eeprom[130] ^= 0xff;
        }
      }
    };

    const { port, writes } = createLinkedPort(fake);
    const image = new Uint8Array(512).fill(6);
    const context = createContext(port, 512);
    context.sessionToken = Uint8Array.from([0x6a, 0x39, 0x57, 0x64]);
    context.pendingOperation = "writeMemory";

    const interpreter = new ProtocolInterpreter(context);
    await expect(interpreter.executeProtocol(createWritableQuanshengConfig(), "writeMemory", image)).rejects.toMatchObject({
      name: "WriteVerifyError",
      address: 128,
    });

    expect(decodePayload(writes.at(-1)!)).toBe(0xdd);
  });

  it("sends a raw ack when ack.framed is false on a framed read", async () => {
    const config = createQuanshengConfig();
    const readStep = (config.readMemory[1] as { read: Record<string, unknown> }).read;
    readStep.ack = { send: ["0x06"], framed: false };

    const { port, writes } = createLinkedPort(fake);
    const context = createContext(port, 512);
    context.sessionToken = Uint8Array.from([0x6a, 0x39, 0x57, 0x64]);

    const interpreter = new ProtocolInterpreter(context);
    await interpreter.executeProtocol(config, "readMemory", context.memoryBuffer);

    expect(writes.filter((wire) => wire.length === 1 && wire[0] === 0x06)).toHaveLength(4);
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