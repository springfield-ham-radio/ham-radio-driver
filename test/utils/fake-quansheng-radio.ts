import type { RadioFraming } from "@springfield/ham-radio-api";
import { createFrameCodec } from "../../src/framing/frame-codec.js";

export const quanshengFraming: RadioFraming = {
  layout: [
    { id: "header", type: "const", bytes: ["0xAB", "0xCD"] },
    { id: "len", type: "length", size: 2, endianness: "little", counts: ["payload"] },
    { id: "payload", type: "payload" },
    { id: "crc", type: "checksum", algorithm: "crc16-xmodem", endianness: "little", covers: ["payload"] },
    { id: "footer", type: "const", bytes: ["0xDC", "0xBA"] },
  ],
  transforms: [
    {
      type: "xor",
      covers: ["payload", "crc"],
      key: [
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
      ],
    },
  ],
  decode: { verifyChecksum: true, resync: "header", maxFrameBytes: 256 },
};

const codec = createFrameCodec(quanshengFraming);
const replyCodec = createFrameCodec({ ...quanshengFraming, decode: { ...quanshengFraming.decode, verifyChecksum: false } });

const readU16le = (bytes: Uint8Array, offset: number): number => bytes[offset]! | (bytes[offset + 1]! << 8);

const sessionTokenFromPayload = (payload: Uint8Array): Uint8Array | undefined => {
  if (payload[0] === 0x1d && payload.length >= 12) {
    return payload.slice(8, 12);
  }

  if (payload.length >= 4) {
    return payload.slice(-4);
  }

  return undefined;
};

const fillSeededEeprom = (size: number): Uint8Array => {
  const out = new Uint8Array(size);
  let seed = 0x9e3779b9;
  for (let index = 0; index < size; index++) {
    seed = (seed * 1_664_525 + 1_013_904_223) >>> 0;
    out[index] = seed & 0xff;
  }
  return out;
};

export class FakeQuanshengRadio {
  readonly eeprom: Uint8Array;
  sessionToken: Uint8Array | undefined;
  firmwareVersion: string;
  failHelloFirst = false;
  failWhenMode = false;

  constructor(size = 8192, firmwareVersion = "k5_2.01.23") {
    this.eeprom = fillSeededEeprom(size);
    this.firmwareVersion = firmwareVersion;
  }

  attach(port: { on: (event: string, listener: (data: Buffer) => void) => void; emit: (event: string, data: Uint8Array) => void }): void {
    port.on("data", (chunk) => {
      void this.handleWire(new Uint8Array(chunk), (bytes) => {
        port.emit("data", Buffer.from(bytes));
      });
    });
  }

  async handleWire(bytes: Uint8Array, respond: (bytes: Uint8Array) => void): Promise<void> {
    const decoder = codec.createDecoder();
    const { frames } = decoder.push(bytes);
    for (const frame of frames) {
      const payload = frame.payload;
      if (this.failHelloFirst) {
        this.failHelloFirst = false;
        continue;
      }

      if (this.failWhenMode && payload[0] === 0x14) {
        respond(replyCodec.encode(Uint8Array.from([0x18, 0x05, 0x00, 0x00])));
        continue;
      }

      const token = sessionTokenFromPayload(payload);
      if (this.sessionToken && token && !token.every((byte, index) => byte === this.sessionToken![index])) {
        continue;
      }

      if (payload[0] === 0x14) {
        this.sessionToken = token;
        const version = new TextEncoder().encode(`${this.firmwareVersion}\0`);
        const reply = new Uint8Array(4 + version.length);
        reply.set([0x15, 0x05, 0x00, 0x00]);
        reply.set(version, 4);
        respond(replyCodec.encode(reply));
        continue;
      }

      if (payload[0] === 0x1b) {
        const address = readU16le(payload, 4);
        const length = payload[6] ?? 0;
        const data = this.eeprom.slice(address, address + length);
        const typedLength = length + 4;
        const reply = new Uint8Array(8 + data.length);
        reply[0] = 0x1c;
        reply[1] = 0x05;
        reply[2] = typedLength & 0xff;
        reply[3] = (typedLength >> 8) & 0xff;
        reply[4] = payload[4]!;
        reply[5] = payload[5]!;
        reply[6] = length;
        reply[7] = 0x00;
        reply.set(data, 8);
        respond(replyCodec.encode(reply));
        continue;
      }

      if (payload[0] === 0x1d) {
        const address = readU16le(payload, 4);
        const length = payload[6] ?? 0;
        const dataStart = 12;
        this.eeprom.set(payload.slice(dataStart, dataStart + length), address);
        respond(replyCodec.encode(Uint8Array.from([0x1e, 0x05, 0x02, 0x00, payload[4]!, payload[5]!])));
      }
    }
  }
}