import type { RadioMemoryConfig, RadioProtocolStep, RadioWriteStep } from "@springfield/ham-radio-api";
import { ProtectedRangeWriteError, WriteAlignmentError } from "../errors.js";
import { bufferOffsetForRadioAddress, isChunkSkipped } from "./write-chunks.js";

export interface WriteChunkPlan {
  segmentName: string;
  address: number;
  length: number;
}

const addressRangeOverlaps = (startA: number, endA: number, startB: number, endB: number): boolean => startA <= endB && startB <= endA;

const overlapsProtect = (
  address: number,
  chunkEnd: number,
  protect: RadioMemoryConfig["protect"],
): { startAddress: number; endAddress: number; reason?: string } | undefined => {
  if (!protect?.length) {
    return undefined;
  }

  return protect.find((range) => addressRangeOverlaps(address, chunkEnd, range.startAddress, range.endAddress));
};

export const buildWriteChunkPlans = (
  steps: RadioProtocolStep[],
  memoryConfig: RadioMemoryConfig,
  bufferLength: number,
): WriteChunkPlan[] => {
  const plans: WriteChunkPlan[] = [];

  for (const step of steps) {
    if (!("write" in step)) {
      continue;
    }

    const write = (step as RadioWriteStep).write;
    const chunkSize = write.chunkSize ?? memoryConfig.chunkSize;
    const alignment = write.alignment;

    for (const segmentName of write.segments) {
      const segment = memoryConfig.segments[segmentName];
      if (!segment) {
        throw new Error(`Segment '${segmentName}' not found in memory config`);
      }

      for (let address = segment.startAddress; address <= segment.endAddress; address += chunkSize) {
        const remaining = segment.endAddress - address + 1;
        const length = Math.min(chunkSize, remaining);
        const chunkEnd = address + length - 1;

        if (isChunkSkipped(address, chunkEnd, write.skip)) {
          continue;
        }

        if (alignment !== undefined) {
          if (address % alignment !== 0 || length % alignment !== 0) {
            throw new WriteAlignmentError(
              `Write chunk at 0x${address.toString(16)} length ${length} is not aligned to ${alignment} bytes`,
            );
          }
        }

        const overlap = overlapsProtect(address, chunkEnd, memoryConfig.protect);
        if (overlap) {
          throw new ProtectedRangeWriteError(
            `Write chunk 0x${address.toString(16)}-0x${chunkEnd.toString(16)} overlaps protected range 0x${overlap.startAddress.toString(16)}-0x${overlap.endAddress.toString(16)}${overlap.reason ? ` (${overlap.reason})` : ""}`,
          );
        }

        bufferOffsetForRadioAddress(address, memoryConfig, bufferLength);
        plans.push({ segmentName, address, length });
      }
    }
  }

  return plans;
};