// INV-VERIFY-024-TOPOLOGY: Entry point main.tsx and retire-legacy-sw import wiring enforce PWA mode off on every load and register no worker.
/**
 * Feature 27 FR-011 (BP-PWA-OFFLINE-BOUNDARY-001), US-27.3.
 *
 * PWA mode is a release-profile switch that can be off. With it off (release
 * 1, O-27-2) no service worker registers, every already-installed worker of
 * this origin is unregistered on the next visit, and every local store is
 * purged on load. The proofs below fail if the unregister loop, the draft
 * purge, the database purge or the start-up wiring is removed.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { vi } from "vitest";
import type { PwaJourneyPartition } from "@/lib/offline/portal-offline-custody";
import {
  CUSTODY_KEY_PREFIX,
  enforcePwaModeOff,
  offlineInventory,
  pwaModeEnabled,
} from "@/lib/offline/portal-offline-custody";
import {
  LEGACY_OFFLINE_DB_NAMES,
  purgeLegacyOfflineQueueData,
} from "@/lib/offline/offline-purge";

const JOURNEY: PwaJourneyPartition = {
  journeyId: "timetable-view",
  stores: ["timetable-projection"],
  intentTypes: [],
  cacheResources: ["/assets/timetable.abc123.js"],
};

interface FakeRegistration {
  readonly scriptURL: string;
  readonly unregister: () => Promise<boolean>;
}

/** Installs the browser worker container: two registrations, either may unregister. */
function installWorkerContainer(urls: readonly string[]): Set<FakeRegistration> {
  const remaining = new Set<FakeRegistration>();
  for (const scriptURL of urls) {
    const registration: FakeRegistration = {
      scriptURL,
      unregister: async () => {
        remaining.delete(registration);
        return true;
      },
    };
    remaining.add(registration);
  }
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { getRegistrations: async () => [...remaining] },
  });
  return remaining;
}

/** Records every database deletion; `databases()` lists what a real browser can enumerate. */
function fakeIndexedDb(names: readonly string[]) {
  const deleted: string[] = [];
  const factory = {
    databases: async () => names.map((name) => ({ name })),
    deleteDatabase: (name: string) => {
      deleted.push(name);
      const request: { onsuccess?: () => void; onerror?: () => void; onblocked?: () => void } = {};
      queueMicrotask(() => request.onsuccess?.());
      return request;
    },
  };
  return { deleted, factory };
}

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  Reflect.deleteProperty(navigator, "serviceWorker");
});

describe("Feature 27 FR-011 (BP-PWA-OFFLINE-BOUNDARY-001) PWA mode off purges and retires", () => {
  it("Feature 27 FR-011 (BP-PWA-OFFLINE-BOUNDARY-001): PWA mode is a profile switch that is off unless a journey is admitted", () => {
    expect(pwaModeEnabled()).toBe(false);
    expect(pwaModeEnabled([])).toBe(false);
    expect(pwaModeEnabled([JOURNEY])).toBe(true);
  });

  it("Feature 27 FR-011 (BP-PWA-OFFLINE-BOUNDARY-001): with PWA mode off every installed worker is unregistered within one visit", async () => {
    const remaining = installWorkerContainer(["/service-worker.js", "/build/worker-42.js"]);
    expect((await offlineInventory()).serviceWorkers).toBe(2);

    await enforcePwaModeOff();

    expect(remaining.size).toBe(0);
    expect((await offlineInventory()).serviceWorkers).toBe(0);
  });

  it("Feature 27 FR-011 (BP-PWA-OFFLINE-BOUNDARY-001): with PWA mode off every local custody store is purged", async () => {
    localStorage.setItem(`${CUSTODY_KEY_PREFIX}${encodeURIComponent("grade-entry")}:p-a:t-1:o-1`, "{}");
    localStorage.setItem(`${CUSTODY_KEY_PREFIX}${encodeURIComponent("grade-entry")}:p-b:t-2:o-2`, "{}");
    localStorage.setItem("theme", "dark");

    await enforcePwaModeOff();

    const keys = Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index));
    expect(keys.filter((key) => key?.startsWith(CUSTODY_KEY_PREFIX))).toEqual([]);
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  it("Feature 27 FR-011 (BP-PWA-OFFLINE-BOUNDARY-001): start-up retires workers and stores on every load and registers none", () => {
    const mainSource = readFileSync(path.resolve(__dirname, "../../main.tsx"), "utf8");
    const retireSource = readFileSync(path.resolve(__dirname, "../../retire-legacy-sw.ts"), "utf8");

    expect(mainSource).toMatch(/^import "\.\/retire-legacy-sw";/m);
    expect(mainSource).toContain("void purgeLegacyOfflineQueueData();");
    expect(mainSource).not.toMatch(/serviceWorker\.register\(/);
    expect(retireSource).toContain("void enforcePwaModeOff();");
  });

  it("Feature 27 FR-011 (BP-PWA-OFFLINE-BOUNDARY-001): with PWA mode off the load purge deletes every IndexedDB database the browser lists", async () => {
    const journeyDb = "bp-pwa:timetable-view:timetable-projection:principal-a:tenant-1:school-1";
    const { deleted, factory } = fakeIndexedDb([journeyDb, "BrightPathDB"]);
    vi.stubGlobal("indexedDB", factory);

    await purgeLegacyOfflineQueueData();

    expect(deleted).toContain(journeyDb);
    for (const legacy of LEGACY_OFFLINE_DB_NAMES) {
      expect(deleted).toContain(legacy);
    }
  });
});
