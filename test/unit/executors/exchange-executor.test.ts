import { EventEmitter } from "events";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { applyExtracts } from "@springfield/ham-radio-utils";
import { ExchangeExecutor } from "@src/executors/exchange-executor.js";
import { KnownFailureReplyError } from "@src/errors.js";
import { ensurePortReceiveTap, getPortReceiveState } from "@src/utils/port-receive-residue.js";
import type { ProtocolContext } from "@src/protocol-context.js";
import { ProtocolContextFactory } from "../utils/test-factories.js";

const FIRMWARE_BASE = "DM32.TEST.0001";

const firmwareReply = (charCount: number): Buffer => {
  const payload = FIRMWARE_BASE.padEnd(charCount, "\0").slice(0, charCount);
  return Buffer.concat([Buffer.from([0x56, 0x01, charCount]), Buffer.from(payload, "ascii")]);
};

describe("ExchangeExecutor variable-length replies", () => {
  let mockPort: EventEmitter;
  let context: ProtocolContext;
  const executor = new ExchangeExecutor();

  const step = {
    send: ["V", "0x01"],
    expect: ["V", "0x01", "$length", "$data"] as const,
    extract: {
      firmwareVersion: { offset: 0, type: "ascii" as const },
    },
  };

  beforeEach(() => {
    mockPort = new EventEmitter();
    context = ProtocolContextFactory.build({
      port: Object.assign(mockPort, { write: () => true }) as ProtocolContext["port"],
    });
    ensurePortReceiveTap(context);
  });

  afterEach(() => {
    mockPort.removeAllListeners();
  });

  it.each([14, 15, 16])("decodes a %i-character firmware string", async (charCount) => {
    const reply = firmwareReply(charCount);
    const expectedPayload = FIRMWARE_BASE.padEnd(charCount, "\0").slice(0, charCount);

    const pending = executor.execute({ ...step, expect: [...step.expect] }, context);
    setImmediate(() => {
      mockPort.emit("data", reply);
    });
    await pending;

    expect(context.variables.get("var.firmwareVersion")).toBe(expectedPayload);
  });

  it("keeps trailing bytes in residue", async () => {
    const reply = Buffer.concat([firmwareReply(14), Buffer.from([0x57, 0x02])]);

    const pending = executor.execute({ ...step, expect: [...step.expect] }, context);
    setImmediate(() => {
      mockPort.emit("data", reply);
    });
    await pending;

    expect(Array.from(getPortReceiveState(context).residue)).toEqual([0x57, 0x02]);
  });

  it("retries after a literal mismatch", async () => {
    let sends = 0;
    context.port = Object.assign(mockPort, {
      write: () => {
        sends += 1;
        setImmediate(() => {
          if (sends === 1) {
            mockPort.emit(
              "data",
              Buffer.concat([Buffer.from([0x56, 0x02, 14]), firmwareReply(14).subarray(3)]),
            );
          } else {
            mockPort.emit("data", firmwareReply(14));
          }
        });
        return true;
      },
    }) as ProtocolContext["port"];
    ensurePortReceiveTap(context);

    await executor.execute(
      { ...step, expect: [...step.expect], retry: { attempts: 2, on: ["mismatch"] } },
      context,
    );
    expect(sends).toBe(2);
  });

  it("throws failWhen before pattern mismatch", async () => {
    const pending = executor.execute(
      {
        send: ["V"],
        expect: ["V", "0x01", "$length", "$data"],
        failWhen: [{ prefix: ["V", "0x15"], message: "radio refused" }],
      },
      context,
    );
    setImmediate(() => {
      mockPort.emit("data", Buffer.from([0x56, 0x15, 0]));
    });

    await expect(pending).rejects.toBeInstanceOf(KnownFailureReplyError);
  });

  it("accepts zero-length payloads", async () => {
    const pending = executor.execute({ ...step, expect: [...step.expect] }, context);
    setImmediate(() => {
      mockPort.emit("data", Buffer.from([0x56, 0x01, 0]));
    });
    await pending;

    expect(context.variables.get("var.firmwareVersion")).toBe("");
    expect(applyExtracts(new Uint8Array(0), step.extract).firmwareVersion).toBe("");
  });
});