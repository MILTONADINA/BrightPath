import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CUSTODY_KEY_PREFIX,
  PORTAL_CUSTODY_APPROVALS,
  PWA_ADMITTED_JOURNEYS,
  cacheInventoryViolations,
  discardDraft,
  draftKey,
  enforcePwaModeOff,
  mayPersistLocally,
  offlineInventory,
  purgeCustodyDrafts,
  pwaModeEnabled,
  readApprovedDraft,
  saveApprovedDraft,
  type PortalCustodyApproval,
} from "@/lib/offline/portal-offline-custody";
import { LEGACY_OFFLINE_DB_NAMES, purgeLegacyOfflineQueueData } from "@/lib/offline/offline-purge";

const NOW = Date.UTC(2026, 10, 10, 12);
const scopeA = { principalId: "p-a", tenantId: "t-1", organizationId: "o-1", workflowId: "notes-draft" };
const scopeB = { ...scopeA, principalId: "p-b" };
const approved: PortalCustodyApproval[] = [
  { workflowId: "notes-draft", dataClass: "staff-note", maxAgeHours: 24 },
];

function custodyKeys(): string[] {
  return Object.keys(localStorage).filter((k) => k.startsWith(CUSTODY_KEY_PREFIX));
}

function fakeBrowser(workers = 1) {
  const unregister = vi.fn().mockResolvedValue(true);
  return {
    unregister,
    overrides: {
      serviceWorker: {
        getRegistrations: vi.fn().mockResolvedValue(Array.from({ length: workers }, () => ({ unregister }))),
      },
    } as unknown as Parameters<typeof enforcePwaModeOff>[0],
  };
}

beforeEach(() => localStorage.clear());

it("journey: BP-PORTAL-OFFLINE-BOUNDARY-AC-001: A portal workflow without a custody approval cannot persist business data", () => {
  // Workflow without approval (the only kind in release 1): nothing is written.
  expect(saveApprovedDraft(scopeA, "staff-note", { body: "x" }, NOW)).toEqual({
    saved: false,
    reason: "no_custody_approval",
  });
  expect(localStorage.length).toBe(0);
  // A separately approved draft is labelled local and is never submitted on reconnect.
  expect(saveApprovedDraft(scopeA, "staff-note", { body: "x" }, NOW, approved)).toEqual({
    saved: true,
    label: "Saved on this device only",
  });
  window.dispatchEvent(new Event("online"));
  expect(readApprovedDraft(scopeA, "staff-note", NOW, approved)).toEqual({ body: "x" });
});

describe("feature 27 portal rows", () => {
  it("BP-PORTAL-OFFLINE-BOUNDARY-001 FR-006: release 1 approves no custody and no workflow may persist", () => {
    expect(PORTAL_CUSTODY_APPROVALS).toEqual([]);
    expect(mayPersistLocally("notes-draft", "staff-note")).toBe(false);
  });

  it("BP-PORTAL-OFFLINE-BOUNDARY-001 FR-006: an unbound scope never persists even with an approval", () => {
    expect(saveApprovedDraft({ ...scopeA, organizationId: "" }, "staff-note", {}, NOW, approved)).toEqual({
      saved: false,
      reason: "unbound_scope",
    });
    expect(custodyKeys()).toEqual([]);
  });

  it("FR-007: a draft is bound to one principal, tenant and leaf school", () => {
    saveApprovedDraft(scopeA, "staff-note", { body: "a" }, NOW, approved);
    expect(readApprovedDraft(scopeB, "staff-note", NOW, approved)).toBeNull();
    expect(readApprovedDraft({ ...scopeA, organizationId: "o-2" }, "staff-note", NOW, approved)).toBeNull();
    expect(draftKey(scopeA)).not.toBe(draftKey(scopeB));
  });

  it("FR-007: sign-out and revocation purge drafts; principal B sees nothing of A", () => {
    saveApprovedDraft(scopeA, "staff-note", { body: "a" }, NOW, approved);
    expect(purgeCustodyDrafts(undefined, approved)).toBe(1);
    expect(readApprovedDraft(scopeA, "staff-note", NOW, approved)).toBeNull();
    saveApprovedDraft(scopeA, "staff-note", { body: "a" }, NOW, approved);
    saveApprovedDraft(scopeB, "staff-note", { body: "b" }, NOW, approved);
    expect(purgeCustodyDrafts(scopeB, approved)).toBe(1);
    expect(readApprovedDraft(scopeB, "staff-note", NOW, approved)).toEqual({ body: "b" });
    // Withdrawn approval: every draft goes, even the signed-in principal's.
    expect(purgeCustodyDrafts(scopeB, [])).toBe(1);
  });

  it("FR-007: an expired draft is purged, not trusted; discard sends nothing", () => {
    saveApprovedDraft(scopeA, "staff-note", { body: "a" }, NOW, approved);
    expect(readApprovedDraft(scopeA, "staff-note", NOW + 25 * 3_600_000, approved)).toBeNull();
    expect(custodyKeys()).toEqual([]);
    saveApprovedDraft(scopeA, "staff-note", { body: "a" }, NOW, approved);
    discardDraft(scopeA);
    expect(custodyKeys()).toEqual([]);
  });

  it("US-27.2: storage quota exhaustion refuses before the UI says saved", () => {
    const spy = vi.spyOn(localStorage, "setItem").mockImplementation(() => {
      throw new DOMException("quota", "QuotaExceededError");
    });
    expect(saveApprovedDraft(scopeA, "staff-note", {}, NOW, approved)).toEqual({
      saved: false,
      reason: "storage_unavailable",
    });
    spy.mockRestore();
  });

  it("FR-011: PWA mode off unregisters every worker, not only the legacy path, and purges drafts", async () => {
    expect(pwaModeEnabled()).toBe(false);
    localStorage.setItem(draftKey(scopeA), "{}");
    const b = fakeBrowser(2);
    await enforcePwaModeOff(b.overrides);
    expect(b.unregister).toHaveBeenCalledTimes(2);
    expect(custodyKeys()).toEqual([]);
  });

  it("FR-011: the load-time purge deletes every listed database, not only the legacy names", async () => {
    const deleted: string[] = [];
    vi.stubGlobal("indexedDB", {
      databases: async () => [{ name: "anything", version: 1 }, { name: "offline-queue", version: 1 }],
      deleteDatabase(name: string) {
        deleted.push(name);
        const request: { onsuccess?: () => void } = {};
        queueMicrotask(() => request.onsuccess?.());
        return request;
      },
    });
    try {
      await purgeLegacyOfflineQueueData();
    } finally {
      vi.unstubAllGlobals();
    }
    expect(deleted).toContain("anything");
    expect(deleted.filter((n) => n === "offline-queue")).toHaveLength(1);
    expect(deleted).toEqual(expect.arrayContaining([...LEGACY_OFFLINE_DB_NAMES]));
  });

  it("FR-011: enforcement never rejects when browser APIs fail", async () => {
    const overrides = {
      serviceWorker: { getRegistrations: vi.fn().mockRejectedValue(new Error("x")) },
    } as unknown as Parameters<typeof enforcePwaModeOff>[0];
    await expect(enforcePwaModeOff(overrides)).resolves.toBeUndefined();
  });

  it("FR-010 / US-27.3: with no admitted journey every cache entry is a violation, signed URLs always", () => {
    expect(PWA_ADMITTED_JOURNEYS).toEqual([]);
    expect(cacheInventoryViolations(["/assets/app-abcdef12.js"])).toEqual(["/assets/app-abcdef12.js"]);
    const journeys = [
      { journeyId: "timetable-read", stores: ["timetable-read:projection"], intentTypes: [], cacheResources: ["/assets/tt-abcdef12.js"] },
    ];
    expect(
      cacheInventoryViolations(
        ["/assets/tt-abcdef12.js", "/files/a.pdf?token=1", "/storage/v1/object/sign/x/a.pdf", "/portal/finance"],
        journeys,
      ),
    ).toEqual(["/files/a.pdf?token=1", "/storage/v1/object/sign/x/a.pdf", "/portal/finance"]);
  });

  it("FR-009 / US-27.3: the inventory dump lists workers, databases and drafts locally", async () => {
    const b = fakeBrowser(1);
    localStorage.setItem(draftKey(scopeA), "{}");
    await expect(offlineInventory(b.overrides)).resolves.toEqual({
      serviceWorkers: 1,
      custodyDraftKeys: [draftKey(scopeA)],
    });
  });
});
