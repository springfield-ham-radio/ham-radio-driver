import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { extractExpectData, matchExpect } from "../../../src/utils/expect-matcher.js";
import type { ProtocolContext } from "../../../src/protocol-context.js";

const baofengUv5r = JSON.parse(readFileSync("test/integration/protocols/baofeng-uv5r.json", "utf8"));

describe("expect-matcher legacy untyped tokens", () => {
  const readExpect = baofengUv5r.readMemory.find((step: { read?: unknown }) => step.read).read.expect;

  it("reads $length from the reply for UV-5R chunk expects", () => {
    const context = {
      memoryConfig: baofengUv5r.memoryConfig,
      variables: new Map<string, unknown>([
        ["segment.address", 0],
        ["segment.length", 64],
        ["currentAddress", 0],
        ["chunkLength", 64],
      ]),
    } as ProtocolContext;

    const reply = Uint8Array.from([0x58, 0x00, 0x00, 0x20, ...new Array(64).fill(0xaa)]);

    expect(matchExpect(Buffer.from(reply), readExpect, context)).toBe(true);
    expect(extractExpectData(reply, readExpect, context)).toEqual(new Uint8Array(32).fill(0xaa));
  });
});