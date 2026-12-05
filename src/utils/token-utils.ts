import type { RadioByteToken, RadioExpect, RadioExpectBytes, RadioExpectPrefix, RadioExpectUntil } from "@springfield/ham-radio-api";
import type { ProtocolContext } from "../protocol-context.js";
import { encodeInteger, parsePlaceholderToken } from "./placeholders.js";

const HEX_BYTE = /^0x[0-9a-fA-F]{1,2}$/i;

export const inclusiveSegmentSize = (startAddress: number, endAddress: number): number => endAddress - startAddress + 1;

export const isExpectBytes = (expect: RadioExpect): expect is RadioExpectBytes =>
  typeof expect === "object" && expect !== null && !Array.isArray(expect) && "bytes" in expect;

export const isExpectUntil = (expect: RadioExpect): expect is RadioExpectUntil =>
  typeof expect === "object" && expect !== null && !Array.isArray(expect) && "until" in expect;

export const isExpectPrefix = (expect: RadioExpect): expect is RadioExpectPrefix =>
  typeof expect === "object" && expect !== null && !Array.isArray(expect) && "prefix" in expect;

export const numberToBytes = (value: number, size: number, endianness: "big" | "little"): number[] => {
  const bytes: number[] = [];
  if (endianness === "big") {
    for (let i = size - 1; i >= 0; i--) {
      bytes.push((value >> (i * 8)) & 0xff);
    }
  } else {
    for (let i = 0; i < size; i++) {
      bytes.push((value >> (i * 8)) & 0xff);
    }
  }
  return bytes;
};

export const parseLiteralByte = (token: RadioByteToken): number | undefined => {
  if (typeof token === "number") {
    if (token < 0 || token > 255) {
      throw new Error(`Byte out of range: ${token}`);
    }
    return token;
  }

  if (HEX_BYTE.test(token)) {
    return Number.parseInt(token, 16);
  }

  if (token.length === 1 && !token.startsWith("$")) {
    return token.charCodeAt(0);
  }

  return undefined;
};

export const getChunkLength = (context: ProtocolContext): number => {
  const fromVar = context.variables.get("chunkLength");
  if (typeof fromVar === "number") {
    return fromVar;
  }
  return context.memoryConfig.chunkSize;
};

export const getCurrentAddress = (context: ProtocolContext): number => context.currentSegment?.currentAddress ?? 0;

export const getBlockNumber = (context: ProtocolContext): number => {
  const chunkSize = context.memoryConfig.chunkSize;
  return Math.floor(getCurrentAddress(context) / chunkSize);
};

const resolveIntegerPlaceholder = (
  name: "address" | "block" | "chunkSize" | "length",
  context: ProtocolContext,
  type?: string,
  offset = 0,
): number[] => {
  let value: number;
  switch (name) {
    case "address":
      value = getCurrentAddress(context);
      break;
    case "block":
      value = getBlockNumber(context);
      break;
    case "chunkSize":
    case "length":
      value = getChunkLength(context);
      break;
    default:
      value = 0;
  }

  value += offset;

  if (type !== undefined) {
    return encodeInteger(value, type as Parameters<typeof encodeInteger>[1]);
  }

  if (name === "address" || name === "block") {
    return numberToBytes(value, context.memoryConfig.addressSize, context.memoryConfig.addressEndianness);
  }

  return [value & 0xff];
};

const resolveVarPlaceholder = (name: string, type: string | undefined, context: ProtocolContext): number[] => {
  const value = context.variables.get(`var.${name}`);
  if (value === undefined) {
    throw new Error(`Unknown session variable: var.${name}`);
  }

  if (type !== undefined && typeof value === "number") {
    return encodeInteger(value, type as Parameters<typeof encodeInteger>[1]);
  }

  if (value instanceof Uint8Array) {
    return Array.from(value);
  }

  if (Array.isArray(value)) {
    return value.map((entry) => {
      if (typeof entry !== "number") {
        throw new Error(`Invalid var.${name} byte value`);
      }
      return entry & 0xff;
    });
  }

  if (typeof value === "string") {
    return [...new TextEncoder().encode(value)];
  }

  throw new Error(`Cannot expand var.${name} to bytes`);
};

const resolvePlaceholder = (token: string, context: ProtocolContext): number[] => {
  const parsed = parsePlaceholderToken(token);
  if (!parsed) {
    throw new Error(`Unknown placeholder: ${token}`);
  }

  if (parsed.kind === "literal" && parsed.name === "$session") {
    const session = context.sessionToken;
    if (!session) {
      throw new Error("Session token is not initialized");
    }
    return Array.from(session);
  }

  if (parsed.kind === "integer") {
    return resolveIntegerPlaceholder(parsed.name, context, parsed.type, parsed.offset);
  }

  if (parsed.kind === "var") {
    return resolveVarPlaceholder(parsed.name, parsed.type, context);
  }

  throw new Error(`Unsupported placeholder: ${token}`);
};

/**
 * Resolve send tokens into wire bytes. `$data` expands to the current chunk payload.
 */
export const resolveSendTokens = (tokens: RadioByteToken[], context: ProtocolContext): number[] => {
  const result: number[] = [];

  for (const token of tokens) {
    if (token === "$data") {
      const data = context.variables.get("segment.data");
      if (data instanceof Uint8Array) {
        result.push(...data);
      }
      continue;
    }

    const literal = parseLiteralByte(token);
    if (literal !== undefined) {
      result.push(literal);
      continue;
    }

    if (typeof token === "string" && token.startsWith("$")) {
      result.push(...resolvePlaceholder(token, context));
      continue;
    }

    throw new Error(`Unable to resolve send token: ${String(token)}`);
  }

  return result;
};