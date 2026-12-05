import { describe, expect, it, vi } from "vitest";
import { EventEmitter } from "events";
import { createFrameCodec } from "../../../src/framing/frame-codec.js";
import { executeExchange } from "../../../src/utils/step-utils.js";
import type { ProtocolContext } from "../../../src/protocol-context.js";
import { quanshengFraming } from "../../utils/fake-quansheng-radio.js";

const hex = (string: string): number[] => string.trim().split(/\s+/).map((part) => Number.parseInt(part, 16));

const replyWire = Uint8Array.from(
  hex("ab cd 14 00 03 69 14 e6 45 a4 52 72 0f 05 e4 6e 20 32 e9 80 16 6c 14 e6 78 65 dc ba"),
);
const replyPayload = Uint8Array.from([
  ...hex("15 05 00 00"),
  ...new TextEncoder().encode("k5_2.01.31"),
  0x00,
  ...new Array(5).fill(0x00),
]);

function createFramedContext(emitOnWrite?: (wire: Uint8Array) => void): ProtocolContext {
  const emitter = new EventEmitter();
  const codec = createFrameCodec(quanshengFraming);
  const port = Object.assign(emitter, {
    isOpen: true,
    write: (data: Uint8Array, callback?: (error?: Error | null) => void) => {
      const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
      emitOnWrite?.(bytes);
      setImmediate(() => {
        emitter.emit("data", Buffer.from(replyWire));
      });
      callback?.();
    },
    update: async () => undefined,
    pipe: () => new EventEmitter(),
  });

  return {
    bufferOffset: 0,
    logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
    memoryBuffer: new Uint8Array(8),
    memoryConfig: {
      addressEndianness: "little",
      addressSize: 2,
      chunkSize: 8,
      segments: { eeprom: { endAddress: 7, startAddress: 0 } },
    },
    port: port as ProtocolContext["port"],
    progressIndicator: { isCanceled: false, setValue: vi.fn() },
    variables: new Map(),
    sessionToken: Uint8Array.from([0x01, 0x02, 0x03, 0x04]),
    frameCodec: codec,
    frameDecoder: codec.createDecoder(),
  };
}

describe("lastReceivedFrame", () => {
  it("stores the raw framed reply bytes", async () => {
    const context = createFramedContext();
    await executeExchange(
      {
        send: ["0x14", "0x05", "0x04", "0x00", "$session"],
        expect: { prefix: ["0x15", "0x05"] },
        framed: true,
        timeout: 500,
      },
      context,
    );

    expect([...(context.variables.get("lastReceivedFrame") as Uint8Array)]).toEqual([...replyWire]);
    expect([...(context.variables.get("lastReceivedData") as Uint8Array)]).toEqual([...replyPayload]);
  });

  it("is set even when expect matching fails", async () => {
    const context = createFramedContext();
    await expect(
      executeExchange(
        {
          send: ["0x14", "0x05", "0x04", "0x00", "$session"],
          expect: ["0xFF"],
          framed: true,
          timeout: 500,
        },
        context,
      ),
    ).rejects.toThrow(/Invalid response pattern/);

    expect([...(context.variables.get("lastReceivedFrame") as Uint8Array)]).toEqual([...replyWire]);
  });

  it("is not set for unframed exchanges", async () => {
    const emitter = new EventEmitter();
    const port = Object.assign(emitter, {
      isOpen: true,
      write: (_data: Uint8Array, callback?: (error?: Error | null) => void) => {
        setImmediate(() => {
          emitter.emit("data", Buffer.from([0x15, 0x05]));
        });
        callback?.();
      },
      update: async () => undefined,
      pipe: () => new EventEmitter(),
    });

    const context: ProtocolContext = {
      bufferOffset: 0,
      logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
      memoryBuffer: new Uint8Array(2),
      memoryConfig: {
        addressEndianness: "little",
        addressSize: 2,
        chunkSize: 2,
        segments: { eeprom: { endAddress: 1, startAddress: 0 } },
      },
      port: port as ProtocolContext["port"],
      progressIndicator: { isCanceled: false, setValue: vi.fn() },
      variables: new Map(),
    };

    await executeExchange({ send: ["0x14"], expect: { bytes: 2 }, framed: false, timeout: 500 }, context);
    expect(context.variables.get("lastReceivedFrame")).toBeUndefined();
  });
});