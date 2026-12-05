import { EventEmitter } from "events";
import { describe, expect, it, vi } from "vitest";
import type { RadioFraming } from "@springfield/ham-radio-api";
import { createFrameCodec } from "../../../src/framing/frame-codec.js";
import { executeExchange } from "../../../src/utils/step-utils.js";
import type { ProtocolContext } from "../../../src/protocol-context.js";

const framing: RadioFraming = {
  layout: [
    { id: "header", type: "const", bytes: ["0xAB", "0xCD"] },
    { id: "len", type: "length", size: 2, endianness: "little", counts: ["payload"] },
    { id: "payload", type: "payload" },
    { id: "crc", type: "checksum", algorithm: "crc16-xmodem", endianness: "little", covers: ["payload"] },
    { id: "footer", type: "const", bytes: ["0xDC", "0xBA"] },
  ],
  decode: { verifyChecksum: true, resync: "header" },
};

describe("executeExchange retry", () => {
  it("retries after a frame decode error", async () => {
    const codec = createFrameCodec(framing);
    const payload = Uint8Array.from([0x15, 0x05, 0x00, 0x00]);
    const good = codec.encode(payload);
    const bad = Uint8Array.from(good);
    bad[bad.length - 3] ^= 0xff;

    let attempts = 0;
    const emitter = new EventEmitter();
    const port = Object.assign(emitter, {
      isOpen: true,
      write: (_data: Uint8Array, callback?: (error?: Error | null) => void) => {
        attempts += 1;
        const reply = attempts === 1 ? bad : good;
        setImmediate(() => emitter.emit("data", Buffer.from(reply)));
        callback?.();
        return true;
      },
      update: async () => undefined,
    });

    const context = {
      port: port as ProtocolContext["port"],
      logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), trace: vi.fn() },
      variables: new Map(),
      frameCodec: codec,
      frameDecoder: codec.createDecoder(),
    } as ProtocolContext;

    const response = await executeExchange(
      {
        send: ["0x14"],
        expect: { prefix: ["0x15", "0x05"] },
        framed: true,
        retry: { attempts: 2, delayMs: 1 },
        timeout: 500,
      },
      context,
    );

    expect(attempts).toBe(2);
    expect([...response]).toEqual([...payload]);
  });
});