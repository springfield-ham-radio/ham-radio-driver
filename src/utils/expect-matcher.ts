import type { RadioByteToken, RadioExpect, RadioExtract } from "@springfield/ham-radio-api";
import type { ProtocolContext } from "../protocol-context.js";
import { KnownFailureReplyError } from "../errors.js";
import { decodeInteger, integerTypeWidth, parsePlaceholderToken } from "./placeholders.js";
import { getChunkLength, getCurrentAddress, isExpectBytes, isExpectPrefix, isExpectUntil, numberToBytes, parseLiteralByte } from "./token-utils.js";

const expectTokens = (expect: RadioByteToken | RadioByteToken[]): RadioByteToken[] => (Array.isArray(expect) ? expect : [expect]);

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

export const applyExtracts = (
  payload: Uint8Array,
  extract: Record<string, RadioExtract> | undefined,
): Record<string, string | number | number[]> => {
  if (!extract) {
    return {};
  }

  const out: Record<string, string | number | number[]> = {};

  for (const [name, rule] of Object.entries(extract)) {
    const sliceEnd = rule.length === undefined ? payload.length : rule.offset + rule.length;
    const slice = payload.slice(rule.offset, sliceEnd);

    switch (rule.type) {
      case "ascii": {
        let text = new TextDecoder().decode(slice);
        if (rule.trim === "nul") {
          const index = text.indexOf("\0");
          if (index >= 0) {
            text = text.slice(0, index);
          }
        }
        out[name] = text;
        break;
      }
      case "bytes":
        out[name] = Array.from(slice);
        break;
      case "hex":
        out[name] = [...slice].map((byte) => byte.toString(16).padStart(2, "0")).join("");
        break;
      default:
        out[name] = decodeInteger(slice, 0, rule.type);
        break;
    }
  }

  return out;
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