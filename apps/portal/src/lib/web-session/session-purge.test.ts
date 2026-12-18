/**
 * SessionPurge serializes private-data cleanup: a later purge never starts before an earlier one settles, a failed
 * purge does not block the next one, and `wait()` (which gates accepting a new session) settles only after every
 * purge queued so far.
 */
import { describe, expect, it } from "vitest";
import { SessionPurge } from "./session-purge";
import type { PurgeReason } from "./local-private-state";

function deferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const REASON: PurgeReason = "logout";

describe("SessionPurge", () => {
  it("starts a second purge only after the first has settled, and wait() covers both", async () => {
    const first = deferred();
    const second = deferred();
    const started: Array<string | null> = [];
    const gates = [first, second];
    const purge = new SessionPurge(async (_reason, owner) => {
      started.push(owner);
      await gates[started.length - 1].promise;
    });

    void purge.run(REASON, "owner-a");
    void purge.run(REASON, "owner-b");
    let waited = false;
    void purge.wait().then(() => {
      waited = true;
    });
    await flush();
    expect(started).toEqual(["owner-a"]);

    first.resolve();
    await flush();
    expect(started).toEqual(["owner-a", "owner-b"]);
    expect(waited).toBe(false);

    second.resolve();
    await flush();
    expect(waited).toBe(true);
  });

  it("a failed purge is reported to its caller and does not block the next purge", async () => {
    const calls: Array<string | null> = [];
    const purge = new SessionPurge(async (_reason, owner) => {
      calls.push(owner);
      if (owner === "owner-a") throw new Error("purge failed");
    });

    await expect(purge.run(REASON, "owner-a")).rejects.toThrow("purge failed");
    await expect(purge.run(REASON, "owner-b")).resolves.toBeUndefined();
    expect(calls).toEqual(["owner-a", "owner-b"]);
    await expect(purge.wait()).resolves.toBeUndefined();
  });
});
