import { beforeEach, describe, expect, it } from "vitest";
import { extractExpectData, getExpectedLength, matchExpect, replyLengthHeaderSize } from "@src/utils/expect-matcher.js";
import type { ProtocolContext } from "@src/protocol-context.js";
import { ProtocolContextFactory } from "./test-factories.js";

describe("expect-matcher", () => {
  let context: ProtocolContext;

  beforeEach(() => {
    context = ProtocolContextFactory.build();
  });

  it("matches an exact ACK byte", () => {
    expect(matchExpect(Buffer.from([0x06]), "0x06", context)).toBe(true);
    expect(matchExpect(Buffer.from([0x06]), 6, context)).toBe(true);
    expect(matchExpect(Buffer.from([0x07]), "0x06", context)).toBe(false);
    expect(getExpectedLength("0x06", context)).toBe(1);
  });

  it("treats until expects as variable-length payloads", () => {
    expect(matchExpect(Buffer.from("ID TH-F6A"), { until: "0x0D" }, context)).toBe(true);
    expect(() => getExpectedLength({ until: "0x0D" }, context)).toThrow(/fixed length/);
    expect(extractExpectData(new Uint8Array([0x49, 0x44]), { until: "0x0D" }, context)).toEqual(new Uint8Array([0x49, 0x44]));
  });

  it("matches opaque byte counts", () => {
    expect(matchExpect(Buffer.from([1, 2, 3, 4, 5, 6, 7, 8]), { bytes: 8 }, context)).toBe(true);
    expect(matchExpect(Buffer.from([1, 2, 3]), { bytes: 8 }, context)).toBe(false);
    expect(getExpectedLength({ bytes: 8 }, context)).toBe(8);
  });

  it("matches a framed read response and extracts $data", () => {
    const expectPattern = ["X", "$address", "$length", "$data"];
    const payload = Buffer.alloc(64, 0xab);
    const frame = Buffer.concat([Buffer.from([0x58, 0x10, 0x00, 64]), payload]);

    expect(getExpectedLength(expectPattern, context)).toBe(4 + 64);
    expect(matchExpect(frame, expectPattern, context)).toBe(true);
    expect(extractExpectData(new Uint8Array(frame), expectPattern, context)).toEqual(new Uint8Array(payload));
  });

  it("sizes the header only for literals, untyped $length, then $data", () => {
    expect(replyLengthHeaderSize(["V", "0x01", 2, "$length", "$data"])).toBe(4);
    expect(replyLengthHeaderSize(["$length", "$data"])).toBeUndefined();
    expect(replyLengthHeaderSize(["V", "$address", "$length", "$data"])).toBeUndefined();
    expect(replyLengthHeaderSize(["V", "$length:u8", "$data"])).toBeUndefined();
    expect(replyLengthHeaderSize(["V", "$length", "$data", "0x06"])).toBeUndefined();
    expect(replyLengthHeaderSize({ bytes: 3 })).toBeUndefined();
  });

  it("matches a Kenwood clone framed read with $block", () => {
    context.currentSegment = {
      ...context.currentSegment!,
      currentAddress: 0x200,
    };
    context.memoryConfig = {
      ...context.memoryConfig,
      chunkSize: 256,
      addressSize: 2,
      addressEndianness: "big",
    };
    context.variables.set("chunkLength", 256);

    const expectPattern = ["W", "$block", "0x00", "0x00", "$data"];
    const payload = Buffer.alloc(256, 0xab);
    const frame = Buffer.concat([Buffer.from([0x57, 0x00, 0x02, 0x00, 0x00]), payload]);

    expect(getExpectedLength(expectPattern, context)).toBe(5 + 256);
    expect(matchExpect(frame, expectPattern, context)).toBe(true);
    expect(extractExpectData(new Uint8Array(frame), expectPattern, context)).toEqual(new Uint8Array(payload));
  });
});
