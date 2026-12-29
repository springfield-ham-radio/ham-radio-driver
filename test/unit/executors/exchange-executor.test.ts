import { EventEmitter } from "events";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { RadioExchange } from "@springfield/ham-radio-api";
import { ExchangeExecutor } from "@src/executors/exchange-executor.js";
import { KnownFailureReplyError } from "@src/errors.js";
import { ensurePortReceiveTap, getPortReceiveState } from "@src/utils/port-receive-residue.js";
import type { ProtocolContext } from "@src/protocol-context.js";
import { ProtocolContextFactory } from "../utils/test-factories.js";

const versionStep = (overrides: Partial<RadioExchange> = {}): RadioExchange => ({
  send: ["V", "0x01"],
  expect: ["V", "0x01", "$length", "$data"],
  extract: { firmwareVersion: { offset: 0, type: "ascii" } },
  timeout: 1000,
  ...overrides,
});

describe("ExchangeExecutor variable-length replies", () => {
  const executor = new ExchangeExecutor();
  let port: EventEmitter;
  let replies: Buffer[][];
  let context: ProtocolContext;

  beforeEach(() => {
    port = new EventEmitter();
    replies = [];
    context = ProtocolContextFactory.build({
      port: Object.assign(port, {
        write: () => {
          const chunks = replies.shift() ?? [];
          setImmediate(() => {
            for (const chunk of chunks) {
              port.emit("data", chunk);
            }
          });
          return true;
        },
      }) as ProtocolContext["port"],
    });
    ensurePortReceiveTap(context);
  });

  afterEach(() => {
    port.removeAllListeners();
  });

  it("reads data split across chunks and keeps trailing bytes as residue", async () => {
    replies.push([Buffer.from([0x56, 0x01, 6, 0x41, 0x42]), Buffer.from([0x43, 0x44, 0x45, 0x46, 0x57, 0x02])]);

    await executor.execute(versionStep(), context);

    expect(context.variables.get("var.firmwareVersion")).toBe("ABCDEF");
    expect(Array.from(getPortReceiveState(context).residue)).toEqual([0x57, 0x02]);
  });

  it("fails on mismatched literals without waiting for data, then retries", async () => {
    replies.push([Buffer.from([0x56, 0x02, 200])], [Buffer.from([0x56, 0x01, 2, 0x41, 0x42])]);

    await executor.execute(versionStep({ retry: { attempts: 2, on: ["mismatch"] } }), context);

    expect(context.variables.get("var.firmwareVersion")).toBe("AB");
  });

  it("reports failWhen instead of a pattern mismatch", async () => {
    replies.push([Buffer.from([0x56, 0x15, 0])]);

    await expect(
      executor.execute(versionStep({ failWhen: [{ prefix: ["V", "0x15"], message: "radio refused" }] }), context),
    ).rejects.toBeInstanceOf(KnownFailureReplyError);
  });

  it("returns an empty payload for a zero length without reading further", async () => {
    replies.push([Buffer.from([0x56, 0x01, 0, 0x57])]);

    await executor.execute(versionStep(), context);

    expect(context.variables.get("var.firmwareVersion")).toBe("");
    expect(Array.from(getPortReceiveState(context).residue)).toEqual([0x57]);
  });
});
