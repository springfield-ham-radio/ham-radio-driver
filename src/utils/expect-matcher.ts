import type { RadioByteToken, RadioExpect } from "@springfield/ham-radio-api";
import type { ProtocolContext } from "../protocol-context.js";
import { KnownFailureReplyError } from "../errors.js";
import {
  decodeInteger,
  integerTypeWidth,
  numberToBytes,
  parseLiteralByte,
  parsePlaceholderToken,
} from "@springfield/ham-radio-utils";
import { getChunkLength, getCurrentAddress, isExpectBytes, isExpectPrefix, isExpectUntil } from "./token-utils.js";

export { applyExtracts } from "@springfield/ham-radio-utils";

const expectTokens = (expect: RadioByteToken | RadioByteToken[]): RadioByteToken[] => (Array.isArray(expect) ? expect : [expect]);

/** Bytes one expect literal token occupies on the wire (today always one). */
export const literalExpectTokenByteWidth = (token: RadioByteToken): number => {
  if (parseLiteralByte(token) === undefined) {
    return 0;
  }

  return 1;
};

/**
 * Top-level unframed exchange: literals, untyped `$length`, then `$data`.
 * Returns the byte count through and including the length byte, or `undefined`.
 */
export const replyLengthHeaderSize = (expect: RadioExpect): number | undefined => {
  if (!Array.isArray(expect) || expect.length < 3) {
    return undefined;
  }

  if (expect.at(-2) !== "$length" || expect.at(-1) !== "$data") {
    return undefined;
  }

  const literals = expect.slice(0, -2);
  if (literals.length < 1) {
    return undefined;
  }

  let size = 0;
  for (const token of literals) {
    const width = literalExpectTokenByteWidth(token);
    if (width === 0) {
      return undefined;
    }

    size += width;
  }

  return size + 1;
};

/** Whether `data` contains a full header and matching literal tokens through `$length`. */
export const matchVariableLengthHeader = (data: Buffer, expect: RadioByteToken[]): boolean => {
  const headerSize = replyLengthHeaderSize(expect);
  if (headerSize === undefined || data.length < headerSize) {
    return false;
  }

  let offset = 0;
  for (const token of expect) {
    if (token === "$data") {
      break;
    }

    if (token === "$length") {
      if (offset >= data.length) {
        return false;
      }

      offset += 1;
      continue;
    }

    const literal = parseLiteralByte(token);
    if (literal === undefined) {
      throw new Error(`Unable to match expect token: ${String(token)}`);
    }

    const width = literalExpectTokenByteWidth(token);
    if (data[offset] !== literal) {
      return false;
    }

    offset += width;
  }

  return data.length >= offset;
};

const getTokenWidth = (token: RadioByteToken, context: ProtocolContext): number => {
  if (token === "$data") {
    return getChunkLength(context);
  }

  if (typeof token === "string" && token.startsWith("$")) {
    const parsed = parsePlaceholderToken(token);
    if (parsed?.kind === "integer" && parsed.type) {
      return integerTypeWidth(parsed.type);
    }

    if (parsed?.kind === "integer" && (parsed.name === "address" || parsed.name === "block")) {
      return context.memoryConfig.addressSize;
    }

    if (parsed?.kind === "integer") {
      return 1;
    }

    if (parsed?.kind === "var" && parsed.type) {
      return integerTypeWidth(parsed.type);
    }
  }

  return 1;
};

const readTypedLengthFromData = (token: string, data: Uint8Array, offset: number): number => {
  const parsed = parsePlaceholderToken(token);
  if (parsed?.kind !== "integer" || parsed.name !== "length" || !parsed.type) {
    throw new Error(`Expected typed length token, got ${token}`);
  }

  const raw = decodeInteger(data, offset, parsed.type);
  return raw - parsed.offset;
};

export const getExpectedLength = (expect: RadioExpect, context: ProtocolContext): number => {
  if (isExpectBytes(expect)) {
    return expect.bytes;
  }

  if (isExpectUntil(expect) || isExpectPrefix(expect)) {
    throw new Error("Delimiter and prefix expects do not have a fixed length without framing");
  }

  let length = 0;
  let dataLength = getChunkLength(context);

  for (const token of expectTokens(expect)) {
    if (token === "$data") {
      length += dataLength;
      continue;
    }

    if (typeof token === "string" && token.startsWith("$length") && token.includes(":")) {
      length += getTokenWidth(token, context);
      continue;
    }

    if (token === "$length" || token === "$chunkSize") {
      length += 1;
      continue;
    }

    length += getTokenWidth(token, context);
  }
  return length;
};

const bytesEqual = (actual: Uint8Array | Buffer, offset: number, expected: number[]): boolean => {
  if (offset + expected.length > actual.length) {
    return false;
  }
  return expected.every((value, index) => actual[offset + index] === value);
};

const resolveExpectIntegerBytes = (token: string, context: ProtocolContext): number[] => {
  const parsed = parsePlaceholderToken(token);
  if (!parsed || parsed.kind !== "integer") {
    throw new Error(`Unable to match expect token: ${token}`);
  }

  let value = 0;
  switch (parsed.name) {
    case "address":
      value = getCurrentAddress(context);
      break;
    case "block":
      value = Math.floor(getCurrentAddress(context) / context.memoryConfig.chunkSize);
      break;
    case "chunkSize":
    case "length":
      value = getChunkLength(context);
      break;
  }
  value += parsed.offset;

  if (parsed.type) {
    return parsed.type.startsWith("u")
      ? numberToBytes(value, integerTypeWidth(parsed.type), parsed.type.endsWith("be") ? "big" : "little")
      : [];
  }

  if (parsed.name === "address" || parsed.name === "block") {
    return numberToBytes(value, context.memoryConfig.addressSize, context.memoryConfig.addressEndianness);
  }

  return [value & 0xff];
};

export const matchExpect = (data: Buffer, expect: RadioExpect, context: ProtocolContext): boolean => {
  if (isExpectBytes(expect)) {
    return data.length === expect.bytes;
  }

  if (isExpectUntil(expect)) {
    return true;
  }

  if (isExpectPrefix(expect)) {
    let offset = 0;
    for (const token of expect.prefix) {
      const literal = parseLiteralByte(token);
      if (literal === undefined) {
        throw new Error(`Prefix expect supports literal tokens only: ${String(token)}`);
      }
      if (data[offset] !== literal) {
        return false;
      }
      offset += 1;
    }
    return data.length >= offset;
  }

  let offset = 0;
  let dataLength = getChunkLength(context);
  let lengthFromReply: number | undefined;

  for (const token of expectTokens(expect)) {
    if (token === "$data") {
      return offset + dataLength <= data.length;
    }

    if (typeof token === "string" && token.startsWith("$length") && token.includes(":")) {
      if (offset + getTokenWidth(token, context) > data.length) {
        return false;
      }
      lengthFromReply = readTypedLengthFromData(token, data, offset);
      dataLength = lengthFromReply;
      offset += getTokenWidth(token, context);
      continue;
    }

    if (
      typeof token === "string" &&
      token !== "$length" &&
      token !== "$chunkSize" &&
      parsePlaceholderToken(token)?.kind === "integer"
    ) {
      const expectedBytes = resolveExpectIntegerBytes(token, context);
      if (!bytesEqual(data, offset, expectedBytes)) {
        return false;
      }
      offset += expectedBytes.length;
      continue;
    }

    if (token === "$length") {
      if (offset >= data.length) {
        return false;
      }
      const fromReply = data[offset] ?? 0;
      if (lengthFromReply !== undefined && fromReply !== (lengthFromReply & 0xff)) {
        return false;
      }
      dataLength = fromReply;
      offset += 1;
      continue;
    }

    if (token === "$chunkSize") {
      if (data[offset] !== (getChunkLength(context) & 0xff)) {
        return false;
      }
      offset += 1;
      continue;
    }

    const literal = parseLiteralByte(token);
    if (literal === undefined) {
      throw new Error(`Unable to match expect token: ${String(token)}`);
    }
    if (data[offset] !== literal) {
      return false;
    }
    offset += 1;
  }

  return data.length >= offset;
};

export const extractExpectData = (data: Uint8Array, expect: RadioExpect, context: ProtocolContext): Uint8Array => {
  if (isExpectBytes(expect) || isExpectUntil(expect)) {
    return data;
  }

  if (isExpectPrefix(expect)) {
    return data;
  }

  const tokens = expectTokens(expect);
  const dataIndex = tokens.indexOf("$data");
  if (dataIndex === -1) {
    return data;
  }

  let offset = 0;
  let dataLength = getChunkLength(context);

  for (let i = 0; i < dataIndex; i++) {
    const token = tokens[i];
    if (typeof token === "string" && token.startsWith("$length") && token.includes(":")) {
      dataLength = readTypedLengthFromData(token, data, offset);
      offset += getTokenWidth(token, context);
    } else if (token === "$length") {
      dataLength = data[offset] ?? dataLength;
      offset += 1;
    } else if (token === "$chunkSize") {
      offset += 1;
    } else if (token === "$address" || token === "$block") {
      offset += context.memoryConfig.addressSize;
    } else if (
      typeof token === "string" &&
      token.startsWith("$") &&
      parsePlaceholderToken(token)?.kind === "integer"
    ) {
      offset += getTokenWidth(token, context);
    } else {
      offset += 1;
    }
  }

  return data.slice(offset, offset + dataLength);
};

export const checkFailWhen = (
  payload: Uint8Array,
  failWhen: { prefix: RadioByteToken[]; message: string }[] | undefined,
): void => {
  if (!failWhen?.length) {
    return;
  }

  for (const rule of failWhen) {
    let matches = true;
    for (let index = 0; index < rule.prefix.length; index++) {
      const literal = parseLiteralByte(rule.prefix[index]!);
      if (literal === undefined || payload[index] !== literal) {
        matches = false;
        break;
      }
    }

    if (matches) {
      throw new KnownFailureReplyError(rule.message);
    }
  }
};