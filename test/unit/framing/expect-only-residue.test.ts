import { describe, expect, it, vi } from "vitest";
import { EventEmitter } from "events";
import { applyExtracts } from "@springfield/ham-radio-utils";
import { createFrameCodec } from "../../../src/framing/frame-codec.js";
import { executeExchange } from "../../../src/utils/step-utils.js";
import type { ProtocolContext } from "../../../src/protocol-context.js";
import { ensurePortReceiveTap, getPortReceiveState } from "../../../src/utils/port-receive-residue.js";
import { FakeQuanshengRadio, quanshengFraming } from "../../utils/fake-quansheng-radio.js";

describe("framed exchange that only expects", () => {
  it("takes the reply to the previous send-only step from the residue", async () => {
    const fake = new FakeQuanshengRadio(8, "k5_2.01.23");
    const emitter = new EventEmitter();
    const port = Object.assign(emitter, {
      isOpen: true,
      write: (data: Uint8Array, callback?: (error?: Error | null) => void) => {
        void fake.handleWire(data, (reply) => {
          emitter.emit("data", Buffer.from(reply));
        });
        callback?.();
      },
      on: emitter.on.bind(emitter),
      off: emitter.off.bind(emitter),
      update: async () => undefined,
      pipe: () => new EventEmitter(),
    });

    const codec = createFrameCodec(quanshengFraming);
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
      sessionToken: Uint8Array.from([0x6a, 0x39, 0x57, 0x64]),
      frameCodec: codec,
      frameDecoder: codec.createDecoder(),
    };

    ensurePortReceiveTap(context);

    await executeExchange({ send: ["0x14", "0x05", "0x04", "0x00", "$session"], framed: true, delay: 20 }, context);
    expect(getPortReceiveState(context).residue.length).toBeGreaterThan(0);

    await executeExchange({ expect: { prefix: ["0x15", "0x05"] }, framed: true, timeout: 200 }, context);

    const payload = context.variables.get("lastReceivedData") as Uint8Array;
    const firmware = applyExtracts(payload, {
      firmwareVersion: { offset: 4, length: 16, type: "ascii", trim: "nul" },
    }).firmwareVersion;
    expect(firmware).toBe("k5_2.01.23");
  });
});
