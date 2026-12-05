import { beforeEach, describe, expect, it, vi } from "vitest";
import { EventEmitter } from "events";
import type { RadioProtocolStep } from "@springfield/ham-radio-api";
import { createFrameCodec } from "../../../src/framing/frame-codec.js";
import { WriteExecutor } from "../../../src/executors/write-executor.js";
import type { ProtocolContext } from "../../../src/protocol-context.js";
import { FakeQuanshengRadio, quanshengFraming } from "../../utils/fake-quansheng-radio.js";

const events: string[] = [];

vi.mock("../../../src/utils/write-chunks.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../src/utils/write-chunks.js")>();
  return {
    ...actual,
    wait: vi.fn(async (milliseconds: number) => {
      events.push(`wait:${milliseconds}`);
    }),
  };
});

const decodeWriteOpcode = (wire: Uint8Array): number | undefined =>
  createFrameCodec({ ...quanshengFraming, decode: { ...quanshengFraming.decode, verifyChecksum: false } })
    .createDecoder()
    .push(wire).frames[0]?.payload[0];

function createLinkedPort(fake: FakeQuanshengRadio) {
  const emitter = new EventEmitter();
  const port = Object.assign(emitter, {
    isOpen: true,
    write: (data: Uint8Array, callback?: (error?: Error | null) => void) => {
      const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
      const opcode = decodeWriteOpcode(bytes);
      if (opcode !== undefined) {
        events.push(`send:0x${opcode.toString(16)}`);
      }
      void fake.handleWire(bytes, (reply) => {
        emitter.emit("data", Buffer.from(reply));
      });
      callback?.();
    },
    update: async () => undefined,
    pipe: () => new EventEmitter(),
  });
  return port;
}

describe("WriteExecutor verify timing", () => {
  let context: ProtocolContext;
  let fake: FakeQuanshengRadio;

  beforeEach(() => {
    events.length = 0;
    fake = new FakeQuanshengRadio(8);
    const port = createLinkedPort(fake);
    const memoryBuffer = Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8]);

    context = {
      bufferOffset: 0,
      logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
      memoryBuffer,
      memoryConfig: {
        addressEndianness: "little",
        addressSize: 2,
        chunkSize: 8,
        segments: { eeprom: { endAddress: 7, startAddress: 0 } },
      },
      port: port as ProtocolContext["port"],
      progressIndicator: { isCanceled: false, setValue: vi.fn() },
      variables: new Map(),
      pendingOperation: "writeMemory",
      sessionToken: Uint8Array.from([0x6a, 0x39, 0x57, 0x64]),
      frameCodec: createFrameCodec(quanshengFraming),
      frameDecoder: createFrameCodec(quanshengFraming).createDecoder(),
      verifyEnabled: true,
      sessionInfo: { operation: "writeMemory", completed: false, extracts: {} },
    };
  });

  const writeStep: RadioProtocolStep = {
    write: {
      segments: ["eeprom"],
      alignment: 8,
      delay: 50,
      send: ["0x1D", "0x05", "$length:u16le+8", "$address", "$length", "0x01", "$session", "$data"],
      expect: ["0x1E", "0x05", "0x02", "0x00", "$address"],
      timeout: 1000,
      verify: {
        send: ["0x1B", "0x05", "0x08", "0x00", "$address", "$length", "0x00", "$session"],
        expect: ["0x1C", "0x05", "$length:u16le+4", "$address", "$length", "0x00", "$data"],
        timeout: 1000,
      },
    },
  };

  it("waits the step delay before the verify read", async () => {
    const executor = new WriteExecutor();
    await executor.execute(writeStep, context);

    expect(events.filter((entry) => entry.startsWith("send:"))).toEqual(["send:0x1d", "send:0x1b"]);
    expect(events).toEqual(["send:0x1d", "wait:50", "send:0x1b"]);
    expect(context.sessionInfo?.verify).toEqual({ enabled: true, chunksVerified: 1 });
  });

  it("keeps write-then-wait order when verify is disabled", async () => {
    context.verifyEnabled = false;
    const executor = new WriteExecutor();
    await executor.execute(writeStep, context);

    expect(events).toEqual(["send:0x1d", "wait:50"]);
    expect(context.sessionInfo?.verify).toBeUndefined();
  });
});