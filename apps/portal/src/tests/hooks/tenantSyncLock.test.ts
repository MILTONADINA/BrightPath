import { describe, expect, it, vi } from "vitest";

import {
  createTenantSyncLockRunner,
  SYNC_LEASE_TIMEOUT_MS,
} from "@/hooks/useOfflineSync/helpers";

class SharedOriginStorage implements Storage {
  private readonly values = new Map<string, string>();

  get length(): number {
    return this.values.size;
  }

  clear(): void {
    this.values.clear();
  }

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  key(index: number): string | null {
    return [...this.values.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("tenant sync lock fallback", () => {
  it("allows only one isolated tab runtime to enter without Web Locks", async () => {
    const storage = new SharedOriginStorage();
    const holdWinner = deferred();
    const entered: string[] = [];
    const firstTab = createTenantSyncLockRunner(() => undefined, {
      resolveStorage: () => storage,
      createOwnerToken: () => "tab-a",
    });
    const secondTab = createTenantSyncLockRunner(() => undefined, {
      resolveStorage: () => storage,
      createOwnerToken: () => "tab-b",
    });

    const first = firstTab("tenant-1", async () => {
      entered.push("tab-a");
      await holdWinner.promise;
    });
    const second = secondTab("tenant-1", async () => {
      entered.push("tab-b");
      await holdWinner.promise;
    });

    await vi.waitFor(() => expect(entered).toHaveLength(1));
    const rejected = entered[0] === "tab-a" ? second : first;
    await expect(rejected).resolves.toBe(false);
    expect(entered).toHaveLength(1);

    holdWinner.resolve();
    await expect(Promise.all([first, second])).resolves.toEqual(
      entered[0] === "tab-a" ? [true, false] : [false, true]
    );
    expect(storage.length).toBe(0);
  });

  it("recovers when a crashed tab's storage lease expires", async () => {
    const storage = new SharedOriginStorage();
    const holdCrashedTab = deferred();
    let now = 10_000;
    let crashedEntered = false;
    const crashedTab = createTenantSyncLockRunner(() => undefined, {
      resolveStorage: () => storage,
      createOwnerToken: () => "crashed-tab",
      now: () => now,
    });
    const recoveringTab = createTenantSyncLockRunner(() => undefined, {
      resolveStorage: () => storage,
      createOwnerToken: () => "recovering-tab",
      now: () => now,
    });

    const abandonedRun = crashedTab("tenant-2", async () => {
      crashedEntered = true;
      await holdCrashedTab.promise;
    });
    await vi.waitFor(() => expect(crashedEntered).toBe(true));

    now += SYNC_LEASE_TIMEOUT_MS + 1;
    let recoveredEntered = false;
    await expect(
      recoveringTab("tenant-2", async () => {
        recoveredEntered = true;
      })
    ).resolves.toBe(true);
    expect(recoveredEntered).toBe(true);

    holdCrashedTab.resolve();
    await expect(abandonedRun).resolves.toBe(true);
    expect(storage.length).toBe(0);
  });

  it("does not remove a lease record that is no longer owned by the releaser", async () => {
    const storage = new SharedOriginStorage();
    const runner = createTenantSyncLockRunner(() => undefined, {
      resolveStorage: () => storage,
      createOwnerToken: () => "original-owner",
      now: () => 50_000,
    });

    await expect(
      runner("tenant-3", async () => {
        const key = storage.key(0);
        expect(key).not.toBeNull();
        storage.setItem(
          key!,
          JSON.stringify({
            owner: "replacement-owner",
            phase: "ready",
            ticket: 1,
            expiresAt: 50_000 + SYNC_LEASE_TIMEOUT_MS,
          })
        );
      })
    ).resolves.toBe(true);

    expect(storage.length).toBe(1);
    expect(storage.getItem(storage.key(0)!)).toContain("replacement-owner");
  });

  it("fails closed when no origin-wide lock primitive is available", async () => {
    const runner = createTenantSyncLockRunner(() => undefined, {
      resolveStorage: () => undefined,
    });
    const sync = vi.fn();

    await expect(runner("tenant-4", sync)).resolves.toBe(false);
    expect(sync).not.toHaveBeenCalled();
  });
});
