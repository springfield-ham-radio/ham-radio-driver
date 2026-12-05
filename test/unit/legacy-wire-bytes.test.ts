import { readFileSync } from "fs";
import { EventEmitter } from "events";
import { describe, expect, it, vi } from "vitest";
import { ProtocolInterpreter } from "../../src/protocol-interpreter.js";
import type { ProtocolContext } from "../../src/protocol-context.js";

const hex = (value: string) => Buffer.from(value, "hex");

describe("legacy wire bytes", () => {
  it("matches the UV-5R integration protocol for the first chunk loop", async () => {
    const config = JSON.parse(readFileSync("test/integration/protocols/baofeng-uv5r.json", "utf8"));
    const writes: string[] = [];
    const emitter = new EventEmitter();
    const port = Object.assign(emitter, {
      isOpen: true,
      write: (data: Uint8Array, callback?: (error?: Error | null) => void) => {
        writes.push(Buffer.from(data).toString("hex"));
        const chunk = Buffer.from(data);
        if (chunk.length === 7) {
          setImmediate(() => emitter.emit("data", hex("06")));
        } else if (chunk.length === 1 && chunk[0] === 0x02) {
          setImmediate(() => emitter.emit("data", hex("0102030405060708")));
        } else if (chunk.length === 1 && chunk[0] === 0x06) {
          setImmediate(() => emitter.emit("data", hex("06")));
        } else if (chunk[0] === 0x53) {
          const address = (chunk[1]! << 8) | chunk[2]!;
          const length = chunk[3]!;
          const response = Buffer.alloc(4 + length);
          response[0] = 0x58;
          response[1] = chunk[1]!;
          response[2] = chunk[2]!;
          response[3] = length;
          response.fill(address & 0xff, 4);
          setImmediate(() => emitter.emit("data", response));
        } else if (chunk[0] === 0x58) {
          setImmediate(() => emitter.emit("data", hex("06")));
        }
        callback?.();
        return true;
      },
      update: async () => undefined,
    });

    const memoryBuffer = new Uint8Array(200);
    const context: ProtocolContext = {
      bufferOffset: 0,
      logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
      memoryBuffer,
      memoryConfig: config.memoryConfig,
      port: port as ProtocolContext["port"],
      progressIndicator: { isCanceled: false, setValue: vi.fn() },
      variables: new Map(),
    };

    await new ProtocolInterpreter(context).executeProtocol(config, "readMemory", memoryBuffer);

    expect(writes).toEqual(["50bbff20120725", "02", "06", "53000040", "06", "53008040", "06"]);
  });

  it("matches the Kenwood TH-D74 wake and identify exchanges", async () => {
    const config = {
      memoryConfig: {
        chunkSize: 256,
        addressSize: 2,
        addressEndianness: "big",
        segments: { image: { startAddress: 0, endAddress: 0 } },
      },
      readMemory: [
        { send: ["0x0D", "0x0D"], expect: ["?", "0x0D", "?", "0x0D"] },
        { send: ["I", "D", "0x0D"], expect: ["I", "D", " ", "T", "H", "-", "D", "7", "4", "0x0D"] },
        { send: ["0", "M", " ", "P", "R", "O", "G", "R", "A", "M", "0x0D"], expect: ["0", "M", "0x0D"] },
      ],
    };
    const writes: string[] = [];
    const emitter = new EventEmitter();
    const replies = new Map<string, Buffer>([
      ["0d0d", hex("3f0d3f0d")],
      ["49440d", hex("49442054482d4437340d")],
      ["304d2050524f4752414d0d", hex("304d0d")],
    ]);

    const port = Object.assign(emitter, {
      isOpen: true,
      write: (data: Uint8Array, callback?: (error?: Error | null) => void) => {
        const wire = Buffer.from(data).toString("hex");
        writes.push(wire);
        const reply = replies.get(wire);
        if (reply) {
          setImmediate(() => emitter.emit("data", reply));
        }
        callback?.();
        return true;
      },
      update: async () => undefined,
    });

    const context: ProtocolContext = {
      bufferOffset: 0,
      logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
      memoryBuffer: new Uint8Array(16),
      memoryConfig: config.memoryConfig,
      port: port as ProtocolContext["port"],
      progressIndicator: { isCanceled: false, setValue: vi.fn() },
      variables: new Map(),
    };

    await new ProtocolInterpreter(context).executeProtocol(config as never, "readMemory", context.memoryBuffer);

    expect(writes).toEqual(["0d0d", "49440d", "304d2050524f4752414d0d"]);
  });
});