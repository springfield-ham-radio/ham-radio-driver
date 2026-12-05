import { EventEmitter } from "events";
import { describe, expect, it } from "vitest";
import type { RadioFraming } from "@springfield/ham-radio-api";
import { createFrameCodec } from "../../../src/framing/frame-codec.js";
import { readFrameWithResidue } from "../../../src/framing/frame-reader.js";
import { readFixedLengthWithResidue } from "../../../src/utils/port-receive-residue.js";
import type { ProtocolContext } from "../../../src/protocol-context.js";

const framing: RadioFraming = {
  layout: [
    { id: "header", type: "const", bytes: ["0xAB", "0xCD"] },
    { id: "len", type: "length", size: 2, endianness: "little", counts: ["payload"] },
    { id: "payload", type: "payload" },
    { id: "crc", type: "checksum", algorithm: "crc16-xmodem", endianness: "little", covers: ["payload"] },
    { id: "footer", type: "const", bytes: ["0xDC", "0xBA"] },
  ],
  decode: { verifyChecksum: false, resync: "header", maxFrameBytes: 256 },
};

const hex = (string: string) => Uint8Array.from(string.trim().split(/\s+/).map((part) => Number.parseInt(part, 16)));

const createPort = () => {
  const emitter = new EventEmitter();
  return Object.assign(emitter, {
    isOpen: true,
    emitData: (bytes: Uint8Array) => emitter.emit("data", Buffer.from(bytes)),
  });
};

describe("framing/frame-reader shared residue", () => {
  it("leaves trailing bytes in the port residue after a framed read", async () => {
    const codec = createFrameCodec(framing);
    const port = createPort();
    const context = {
      port: port as ProtocolContext["port"],
      logger: { debug() {} },
      variables: new Map(),
      frameDecoder: codec.createDecoder(),
    } as ProtocolContext;

    const payload = hex("14 05 04 00 6a 39 57 64");
    const wire = Uint8Array.from([...codec.encode(payload), 0xff, 0x00]);
    const pending = readFrameWithResidue(context, context.frameDecoder!, 500, "hello", undefined);
    port.emitData(wire);
    const frame = await pending.promise;

    expect([...frame.payload]).toEqual([...payload]);
    expect([...context.portReceiveState!.residue]).toEqual([0xff, 0x00]);
  });

  it("reads a frame split across port chunks", async () => {
    const codec = createFrameCodec(framing);
    const port = createPort();
    const context = {
      port: port as ProtocolContext["port"],
      logger: { debug() {} },
      variables: new Map(),
      frameDecoder: codec.createDecoder(),
    } as ProtocolContext;

    const payload = hex("14 05 04 00 6a 39 57 64");
    const wire = codec.encode(payload);
    const pending = readFrameWithResidue(context, context.frameDecoder!, 500, "split", undefined);
    port.emitData(wire.subarray(0, 5));
    port.emitData(wire.subarray(5));
    const frame = await pending.promise;

    expect([...frame.payload]).toEqual([...payload]);
  });

  it("returns the second frame on the next read when two complete frames arrive in one chunk", async () => {
    const codec = createFrameCodec(framing);
    const port = createPort();
    const context = {
      port: port as ProtocolContext["port"],
      logger: { debug() {} },
      variables: new Map(),
      frameDecoder: codec.createDecoder(),
    } as ProtocolContext;

    const payload1 = hex("15 05 00 00 41");
    const payload2 = hex("1c 05 00 00 42");
    const wire = Uint8Array.from([...codec.encode(payload1), ...codec.encode(payload2)]);

    const pending1 = readFrameWithResidue(context, context.frameDecoder!, 500, "first", undefined);
    port.emitData(wire);
    const frame1 = await pending1.promise;
    expect([...frame1.payload]).toEqual([...payload1]);

    const pending2 = readFrameWithResidue(context, context.frameDecoder!, 500, "second", undefined);
    const frame2 = await pending2.promise;
    expect([...frame2.payload]).toEqual([...payload2]);
  });

  it("does not replay a framed reply after an unframed fixed read installed the tap", async () => {
    const codec = createFrameCodec(framing);
    const port = createPort();
    const context = {
      port: port as ProtocolContext["port"],
      logger: { debug() {} },
      variables: new Map(),
      frameDecoder: codec.createDecoder(),
    } as ProtocolContext;

    const payload1 = hex("15 05 00 00 41");
    const payload2 = hex("1c 05 00 00 42");
    const wire1 = codec.encode(payload1);
    const wire2 = codec.encode(payload2);

    const fixed = readFixedLengthWithResidue(context, 1, 500, "wake", undefined);
    port.emitData(Uint8Array.from([0x55]));
    await fixed.promise;

    const pending1 = readFrameWithResidue(context, context.frameDecoder!, 500, "first", undefined);
    await new Promise((resolve) => setImmediate(resolve));
    port.emitData(wire1);
    const frame1 = await pending1.promise;

    const pending2 = readFrameWithResidue(context, context.frameDecoder!, 500, "second", undefined);
    let settledEarly = false;
    void pending2.promise.then(() => {
      settledEarly = true;
    });
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(settledEarly).toBe(false);

    port.emitData(wire2);
    const frame2 = await pending2.promise;
    expect([...frame1.payload]).toEqual([...payload1]);
    expect([...frame2.payload]).toEqual([...payload2]);
  });
});