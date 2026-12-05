import type { RadioChecksumAlgorithm, RadioFraming } from "@springfield/ham-radio-api";
import * as utils from "@springfield/ham-radio-utils";
import { describe, expect, it } from "vitest";
import { createFrameCodec as createDriverCodec } from "../../../src/framing/frame-codec.js";
import { computeChecksum as driverComputeChecksum, crcRocksoft as driverCrcRocksoft } from "../../../src/framing/checksums.js";
import { applyExtracts as driverApplyExtracts } from "../../../src/utils/expect-matcher.js";
import {
  decodeInteger as driverDecodeInteger,
  encodeInteger as driverEncodeInteger,
  integerTypeWidth as driverIntegerTypeWidth,
  parsePlaceholderToken as driverParsePlaceholder,
} from "../../../src/utils/placeholders.js";
import { numberToBytes as driverNumberToBytes, parseLiteralByte as driverParseLiteralByte } from "../../../src/utils/token-utils.js";
import { FrameDecodeError as driverFrameDecodeError } from "../../../src/errors.js";

const hex = (string: string): number[] => string.trim().split(/\s+/).map((part) => Number.parseInt(part, 16));

const xorKey = [
  "0x16",
  "0x6C",
  "0x14",
  "0xE6",
  "0x2E",
  "0x91",
  "0x0D",
  "0x40",
  "0x21",
  "0x35",
  "0xD5",
  "0x40",
  "0x13",
  "0x03",
  "0xE9",
  "0x80",
] as const;

const spec63Framing: RadioFraming = {
  layout: [
    { id: "header", type: "const", bytes: ["0xAB", "0xCD"] },
    { id: "len", type: "length", size: 2, endianness: "little", counts: ["payload"] },
    { id: "payload", type: "payload" },
    { id: "crc", type: "checksum", algorithm: "crc16-xmodem", endianness: "little", covers: ["payload"] },
    { id: "footer", type: "const", bytes: ["0xDC", "0xBA"] },
  ],
  transforms: [{ type: "xor", covers: ["payload", "crc"], key: [...xorKey] }],
  decode: { verifyChecksum: true, resync: "header", maxFrameBytes: 256 },
};

const helloPayload = Uint8Array.from(hex("14 05 04 00 01 02 03 04"));
const helloWire = hex("ab cd 08 00 02 69 10 e6 2f 93 0e 44 fd 75 dc ba");
const replyWire = hex(
  "ab cd 14 00 03 69 14 e6 45 a4 52 72 0f 05 e4 6e 20 32 e9 80 16 6c 14 e6 78 65 dc ba",
);
const replyPayload = Uint8Array.from([
  ...hex("15 05 00 00"),
  ...new TextEncoder().encode("k5_2.01.31"),
  0x00,
  ...new Array(5).fill(0x00),
]);

/** Simple LCG for deterministic payload lengths and bytes. */
const seededByte = (seed: number, index: number): number => {
  let state = (seed ^ (index + 1) * 0x9e3779b9) >>> 0;
  state = (state * 1_664_525 + 1_013_904_223) >>> 0;
  return state & 0xff;
};

const seededPayload = (seed: number, length: number): Uint8Array => {
  const out = new Uint8Array(length);
  for (let i = 0; i < length; i++) {
    out[i] = seededByte(seed, i);
  }
  return out;
};

const checksumPresets: RadioChecksumAlgorithm[] = [
  "crc16-xmodem",
  "crc16-ibm-3740",
  "crc16-kermit",
  "crc16-modbus",
  "crc16-arc",
  "crc8-smbus",
  "sum8",
  { sum8: { complement: "ones" } },
  { sum8: { complement: "twos" } },
  "xor8",
  {
    crc: {
      width: 16,
      poly: "0x1021",
      init: "0xFFFF",
      refIn: false,
      refOut: false,
      xorOut: "0x0000",
      check: "0x29B1",
    },
  },
];

const framingVariants = (): RadioFraming[] => {
  const catalog = seededPayload(0xabc, 9);
  const variants: RadioFraming[] = [];

  for (const algorithm of checksumPresets) {
    variants.push({
      layout: [
        { id: "header", type: "const", bytes: ["0xAB", "0xCD"] },
        { id: "len", type: "length", size: 2, endianness: "little", counts: ["payload"] },
        { id: "payload", type: "payload" },
        { id: "crc", type: "checksum", algorithm, endianness: "little", covers: ["payload"] },
        { id: "footer", type: "const", bytes: ["0xDC", "0xBA"] },
      ],
      transforms: [{ type: "xor", covers: ["payload", "crc"], key: [...xorKey], keyStart: "span" }],
      decode: { verifyChecksum: true, resync: "header", maxFrameBytes: 512 },
    });
    variants.push({
      layout: [
        { id: "header", type: "const", bytes: ["0xFE", "0xED"] },
        { id: "len", type: "length", size: 2, endianness: "big", adjust: 1, counts: ["len", "payload"] },
        { id: "payload", type: "payload" },
        { id: "crc", type: "checksum", algorithm, endianness: "big", covers: ["payload"] },
      ],
      transforms: [{ type: "xor", covers: ["payload", "crc"], key: [...xorKey], keyStart: "frame" }],
      decode: { verifyChecksum: true, resync: "header", maxFrameBytes: 512 },
    });
  }

  variants.push({
    layout: [
      { id: "header", type: "const", bytes: ["0xAB"] },
      { id: "len", type: "length", size: 1, counts: ["payload"] },
      { id: "payload", type: "payload" },
      { id: "sum", type: "checksum", algorithm: "sum8", covers: ["payload"] },
    ],
    decode: { verifyChecksum: true, resync: "none", maxFrameBytes: 128 },
  });

  variants.push(spec63Framing);

  return variants;
};

describe("codec parity (driver vs @springfield/ham-radio-utils)", () => {
  it("matches ADR 0014 section 6.3 golden hello and reply frames", () => {
    const driverCodec = createDriverCodec(spec63Framing);
    const utilsCodec = utils.createFrameCodec(spec63Framing);

    const driverHello = [...driverCodec.encode(helloPayload)];
    const utilsHello = [...utilsCodec.encode(helloPayload)];
    expect(driverHello).toEqual(helloWire);
    expect(utilsHello).toEqual(helloWire);
    expect(driverHello).toEqual(utilsHello);

    expect([...driverComputeChecksum(helloPayload, "crc16-xmodem")]).toEqual(hex("dc 40"));
    expect([...utils.computeChecksum(helloPayload, "crc16-xmodem")]).toEqual(hex("dc 40"));

    const driverDecoded = driverCodec.createDecoder().push(Uint8Array.from(replyWire));
    const utilsDecoded = utilsCodec.createDecoder().push(Uint8Array.from(replyWire));
    expect(driverDecoded.error).toBeUndefined();
    expect(utilsDecoded.error).toBeUndefined();
    expect([...driverDecoded.frames[0]!.payload]).toEqual([...replyPayload]);
    expect([...utilsDecoded.frames[0]!.raw]).toEqual(replyWire);

    const extractRule = { firmwareVersion: { offset: 4, length: 16, type: "ascii" as const, trim: "nul" as const } };
    expect(driverApplyExtracts(replyPayload, extractRule)).toEqual(utils.applyExtracts(replyPayload, extractRule));
    expect(driverApplyExtracts(replyPayload, extractRule).firmwareVersion).toBe("k5_2.01.31");
  });

  it("encodes and decodes the differential corpus identically", () => {
    const variants = framingVariants();

    for (let seed = 0; seed < 40; seed++) {
      const length = seed % 301;
      const payload = seededPayload(seed, length);
      const framing = variants[seed % variants.length]!;

      const driverCodec = createDriverCodec(framing);
      const utilsCodec = utils.createFrameCodec(framing);

      const driverWire = driverCodec.encode(payload);
      const utilsWire = utilsCodec.encode(payload);
      expect([...driverWire]).toEqual([...utilsWire]);

      const driverDecoder = driverCodec.createDecoder();
      const utilsDecoder = utilsCodec.createDecoder();

      const driverResult = driverDecoder.push(driverWire);
      const utilsResult = utilsDecoder.push(utilsWire);
      expect(driverResult.error).toBeUndefined();
      expect(utilsResult.error).toBeUndefined();
      expect([...driverResult.frames[0]!.payload]).toEqual([...payload]);
      expect([...utilsResult.frames[0]!.payload]).toEqual([...payload]);
      expect([...driverResult.frames[0]!.raw]).toEqual([...utilsResult.frames[0]!.raw]);

      let driverOneByte: Uint8Array | undefined;
      let utilsOneByte: Uint8Array | undefined;
      const dDec = driverCodec.createDecoder();
      const uDec = utilsCodec.createDecoder();
      for (let i = 0; i < driverWire.length; i++) {
        const slice = driverWire.subarray(i, i + 1);
        const dr = dDec.push(slice);
        const ur = uDec.push(slice);
        if (dr.frames[0]) {
          driverOneByte = dr.frames[0].payload;
        }
        if (ur.frames[0]) {
          utilsOneByte = ur.frames[0].payload;
        }
      }
      expect([...driverOneByte!]).toEqual([...payload]);
      expect([...utilsOneByte!]).toEqual([...payload]);
    }
  });

  it("cross-decodes and reports identical checksum errors", () => {
    const framing = spec63Framing;
    const driverCodec = createDriverCodec(framing);
    const utilsCodec = utils.createFrameCodec(framing);
    const wire = driverCodec.encode(helloPayload);
    const corrupted = Uint8Array.from(wire);
    corrupted[corrupted.length - 3] ^= 0xff;

    const crossDriverOnUtils = utilsCodec.createDecoder().push(corrupted);
    const crossUtilsOnDriver = driverCodec.createDecoder().push(corrupted);
    expect(crossDriverOnUtils.error?.name).toBe(crossUtilsOnDriver.error?.name);
    expect(crossDriverOnUtils.error?.message).toBe(crossUtilsOnDriver.error?.message);
    expect(crossDriverOnUtils.error?.name).toBe(utils.FrameDecodeError.name);
    expect(crossDriverOnUtils.error).toBeInstanceOf(utils.FrameDecodeError);
    expect(crossUtilsOnDriver.error).toBeInstanceOf(driverFrameDecodeError);

    expect(utils.PlaceholderRangeError.name).toBe("PlaceholderRangeError");
    expect(() => driverEncodeInteger(256, "u8")).toThrow();
    expect(() => utils.encodeInteger(256, "u8")).toThrow(utils.PlaceholderRangeError);
  });

  it("matches helper functions byte-for-byte", () => {
    expect(driverCrcRocksoft(catalogBytes(), utils.resolveCrcParameters("crc16-xmodem")!)).toBe(
      utils.crcRocksoft(catalogBytes(), utils.resolveCrcParameters("crc16-xmodem")!),
    );

    expect(driverParsePlaceholder("$length:u16le+8")).toEqual(utils.parsePlaceholderToken("$length:u16le+8"));
    expect(driverIntegerTypeWidth("u16le")).toBe(utils.integerTypeWidth("u16le"));
    expect(driverEncodeInteger(0x1234, "u16le")).toEqual(utils.encodeInteger(0x1234, "u16le"));
    expect(driverDecodeInteger(Uint8Array.from([0x34, 0x12]), 0, "u16le")).toBe(
      utils.decodeInteger(Uint8Array.from([0x34, 0x12]), 0, "u16le"),
    );

    expect(driverNumberToBytes(0x1234, 2, "big")).toEqual(utils.numberToBytes(0x1234, 2, "big"));
    expect(driverParseLiteralByte("0x06")).toBe(utils.parseLiteralByte("0x06"));
  });
});

function catalogBytes(): Uint8Array {
  return new TextEncoder().encode("123456789");
}