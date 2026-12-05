import type { RadioByteToken, RadioSession } from "@springfield/ham-radio-api";
import { parseLiteralByte } from "./token-utils.js";

export const createSessionTokenBytes = (
  session: RadioSession,
  randomBytes: (length: number) => Uint8Array,
): Uint8Array => {
  const { length, value } = session.token;

  if (value === "random") {
    const token = randomBytes(length);
    if (token.length !== length) {
      throw new Error(`Session token RNG returned ${token.length} bytes, expected ${length}`);
    }
    return token;
  }

  if (value.length !== length) {
    throw new Error(`Fixed session token length ${value.length} does not match configured length ${length}`);
  }

  const bytes: number[] = [];
  for (const token of value as RadioByteToken[]) {
    const literal = parseLiteralByte(token);
    if (literal === undefined) {
      throw new Error(`Invalid session token byte: ${String(token)}`);
    }
    bytes.push(literal);
  }

  return Uint8Array.from(bytes);
};

export const defaultRandomBytes = (length: number): Uint8Array => {
  const out = new Uint8Array(length);
  crypto.getRandomValues(out);
  return out;
};