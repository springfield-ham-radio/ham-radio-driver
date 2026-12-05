import { describe, expect, it } from "vitest";
import { RadioModelId } from "@springfield/ham-radio-api";
import { buildWriteChunkPlans } from "../../../src/utils/write-plan.js";
import { ProtectedRangeWriteError, WriteAlignmentError } from "../../../src/errors.js";

describe("write-plan", () => {
  const memoryConfig = {
    chunkSize: 128,
    addressSize: 2,
    addressEndianness: "little" as const,
    segments: {
      channels: { startAddress: 0, endAddress: 3423 },
    },
    protect: [
      { startAddress: 3888, endAddress: 3903, reason: "AES key" },
      { startAddress: 7424, endAddress: 8191, reason: "calibration" },
    ],
  };

  it("refuses protected ranges before sending", () => {
    expect(() =>
      buildWriteChunkPlans(
        [
          {
            write: {
              segments: ["channels"],
              send: ["X"],
              expect: 0x06,
            },
          },
        ],
        memoryConfig,
        8192,
      ),
    ).not.toThrow();

    expect(() =>
      buildWriteChunkPlans(
        [
          {
            write: {
              segments: ["settings"],
              send: ["X"],
              expect: 0x06,
            },
          },
        ],
        {
          ...memoryConfig,
          segments: {
            settings: { startAddress: 3632, endAddress: 3919 },
          },
        },
        8192,
      ),
    ).toThrow(ProtectedRangeWriteError);
  });

  it("refuses misaligned write chunks", () => {
    expect(() =>
      buildWriteChunkPlans(
        [
          {
            write: {
              segments: ["channels"],
              send: ["X"],
              expect: 0x06,
              alignment: 8,
              chunkSize: 81,
            },
          },
        ],
        memoryConfig,
        8192,
      ),
    ).toThrow(WriteAlignmentError);
  });
});