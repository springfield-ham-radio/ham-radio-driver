import { describe, expect, it, vi } from "vitest";
import { EventEmitter } from "events";
import { createFrameCodec } from "../../../src/framing/frame-codec.js";
import { executeExchange } from "../../../src/utils/step-utils.js";
import type { ProtocolContext } from "../../../src/protocol-context.js";
import { ensurePortReceiveTap, getPortReceiveState } from "../../../src/utils/port-receive-residue.js";
import { quanshengFraming } from "../../utils/fake-quansheng-radio.js";

const hex = (string: string): number[] => string.trim().split(/\s+/).map((part) => Number.parseInt(part, 16));

const staleReplyWire = Uint8Array.from(
  hex("ab cd 14 00 03 69 14 e6 45 a4 52 72 0f 05 e4 6e 20 32 e9 80 16 6c 14 e6 78 65 dc ba"),
);

/**
 * Characterisation: on the first framed read attempt the driver feeds any port
 * residue into the frame decoder before the send finishes. A complete stale
 * frame left in residue can satisfy the expect without a fresh radio reply.
 */
describe("stale frame in port residue (characterisation)", () => {
  it("accepts a stale complete frame as the first framed reply without new port data", async () => {
    const emitter = new EventEmitter();
    const writes: Uint8Array[] = [];
    let portDataEmitted = false;

    const codec = createFrameCodec(quanshengFraming);
    const port = Object.assign(emitter, {
      isOpen: true,
      write: (data: Uint8Array, callback?: (error?: Error | null) => void) => {
        writes.push(Uint8Array.from(data));
        callback?.();
      },
      on: emitter.on.bind(emitter),
      off: emitter.off.bind(emitter),
      update: async () => undefined,
      pipe: () => new EventEmitter(),
    });

    emitter.on("data", () => {
      portDataEmitted = true;
    });

    const context: ProtocolContext = {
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

    ensurePortReceiveTap(context);
    getPortReceiveState(context).residue = new Uint8Array(staleReplyWire);

    await executeExchange(
      {
        send: ["0x14", "0x05", "0x04", "0x00", "$session"],
        expect: { prefix: ["0x15", "0x05"] },
        framed: true,
        timeout: 500,
      },
      context,
    );

    expect(portDataEmitted).toBe(false);
    expect(writes).toHaveLength(1);
    expect([...(context.variables.get("lastReceivedFrame") as Uint8Array)]).toEqual([...staleReplyWire]);
    expect(getPortReceiveState(context).residue.length).toBe(0);
  });
});