import { describe, expect, it } from "vitest";
import type { ProtocolContext } from "../../../src/protocol-context.js";
import { encodeInteger, parsePlaceholderToken } from "../../../src/utils/placeholders.js";
import { resolveSendTokens } from "../../../src/utils/token-utils.js";
import { PlaceholderRangeError } from "../../../src/errors.js";
import { RadioMemoryConfigFactory } from "./test-factories.js";

describe("typed placeholders", () => {
  const context: ProtocolContext = {
    bufferOffset: 0,
    logger: { debug() {}, info() {}, warn() {}, error() {} },
    memoryBuffer: new Uint8Array(0),
    memoryConfig: RadioMemoryConfigFactory.build({ chunkSize: 16, addressSize: 2, addressEndianness: "little" }),
    port: {} as ProtocolContext["port"],
    progressIndicator: { isCanceled: false, setValue() {} },
    variables: new Map([["chunkLength", 16]]),
    sessionToken: Uint8Array.from([0x6a, 0x39, 0x57, 0x64]),
  };

  it("parses typed placeholder tokens", () => {
    expect(parsePlaceholderToken("$length:u16le+8")).toMatchObject({ kind: "integer", type: "u16le", offset: 8 });
    expect(parsePlaceholderToken("$var.firmwareVersion")).toMatchObject({ kind: "var", name: "firmwareVersion" });
  });

  it("encodes chunk length with typed offsets", () => {
    context.variables.set("chunkLength", 128);
    expect(resolveSendTokens(["$length:u16le+8"], context)).toEqual([0x88, 0x00]);
    expect(resolveSendTokens(["$length:u16le+4"], context)).toEqual([0x84, 0x00]);
  });

  it("throws when a typed value does not fit", () => {
    expect(() => encodeInteger(256, "u8")).toThrow(PlaceholderRangeError);
  });
});