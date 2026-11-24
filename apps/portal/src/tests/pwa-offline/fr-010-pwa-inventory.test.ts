/**
 * Feature 27 FR-010 (BP-PWA-OFFLINE-BOUNDARY-001), US-27.3.
 *
 * Cache and replay inventories contain only resources and intents that
 * belong to an admitted journey. Unrelated routes, private signed file URLs
 * and generic writes are never cached or replayed; with PWA mode off both
 * inventories are empty. Release 1 admits no journey (O-27-2), so the
 * positive branches use constructed declarations and the shipped default is
 * proved to retain nothing.
 */
import { describe, expect, it } from "vitest";
import type { PwaJourneyPartition } from "@/lib/offline/portal-offline-custody";
import {
  cacheInventoryViolations,
  isSignedPrivateUrl,
  pwaModeEnabled,
} from "@/lib/offline/portal-offline-custody";
import {
  activeJourneys,
  partitionViolations,
  replayInventory,
  type PwaJourneyDeclaration,
} from "@/lib/offline/pwa-journey-partitions";

const SIGNED = "https://project.supabase.co/storage/v1/object/sign/docs/report.pdf?token=abc";

const TIMETABLE: PwaJourneyDeclaration = {
  journeyId: "timetable-view",
  stores: ["timetable-projection"],
  intentTypes: [],
  projectionTypes: ["TimetableWeek"],
  cacheResources: ["/assets/timetable.abc123.js"],
  retention: { kind: "max_age", maxAgeHours: 24 },
  purgeOn: ["sign_out", "revocation", "profile_withdrawal"],
};

const NOTES: PwaJourneyDeclaration = {
  journeyId: "staff-note",
  stores: ["note-intents"],
  intentTypes: ["staff_note.create"],
  projectionTypes: [],
  cacheResources: ["/assets/note-editor.def456.js"],
  retention: { kind: "session" },
  purgeOn: ["sign_out", "revocation", "profile_withdrawal"],
};

const partitionOf = (journey: PwaJourneyDeclaration): PwaJourneyPartition => ({
  journeyId: journey.journeyId,
  stores: journey.stores,
  intentTypes: journey.intentTypes,
  cacheResources: journey.cacheResources,
});

const DECLARATIONS = [TIMETABLE, NOTES];
const ADMITTED = DECLARATIONS.map(partitionOf);

describe("Feature 27 FR-010 (BP-PWA-OFFLINE-BOUNDARY-001) inventories are journey-scoped", () => {
  it("Feature 27 FR-010 (BP-PWA-OFFLINE-BOUNDARY-001): cache inventory accepts an admitted journey's resource and rejects unrelated routes and signed URLs", () => {
    expect(cacheInventoryViolations(["/assets/timetable.abc123.js"], [partitionOf(TIMETABLE)])).toEqual([]);
    expect(
      cacheInventoryViolations(
        ["/assets/timetable.abc123.js", "/admin/finance/invoices", SIGNED],
        [partitionOf(TIMETABLE)],
      ),
    ).toEqual(["/admin/finance/invoices", SIGNED]);
  });

  it("Feature 27 FR-010 (BP-PWA-OFFLINE-BOUNDARY-001): with PWA mode off every Cache Storage entry is a violation", () => {
    expect(pwaModeEnabled()).toBe(false);
    expect(
      cacheInventoryViolations([
        "/assets/timetable.abc123.js",
        "/assets/note-editor.def456.js",
        "/admin/finance/invoices",
        SIGNED,
      ]),
    ).toEqual([
      "/assets/timetable.abc123.js",
      "/assets/note-editor.def456.js",
      "/admin/finance/invoices",
      SIGNED,
    ]);
  });

  it("Feature 27 FR-010 (BP-PWA-OFFLINE-BOUNDARY-001): replay inventory lists only declared intent types of an admitted journey", () => {
    const intents = [
      { journeyId: "staff-note", intentType: "staff_note.create", intentId: "i-declared" },
      { journeyId: "staff-note", intentType: "http.post", intentId: "i-generic-write" },
      { journeyId: "staff-note", intentType: "staff_note.create", intentId: "i-signed", url: SIGNED },
      { journeyId: "timetable-view", intentType: "staff_note.create", intentId: "i-foreign-type" },
      { journeyId: "fee-payment", intentType: "fee.pay", intentId: "i-unrelated-journey" },
    ];

    expect(replayInventory(intents, DECLARATIONS, ADMITTED)).toEqual([intents[0]]);
  });

  it("Feature 27 FR-010 (BP-PWA-OFFLINE-BOUNDARY-001): with PWA mode off the replay inventory is empty", () => {
    const intents = [
      { journeyId: "staff-note", intentType: "staff_note.create", intentId: "i-1" },
      { journeyId: "timetable-view", intentType: "timetable.view", intentId: "i-2" },
    ];

    expect(pwaModeEnabled()).toBe(false);
    expect(replayInventory(intents)).toEqual([]);
    expect(replayInventory(intents, DECLARATIONS, [])).toEqual([]);
  });

  it("Feature 27 FR-010 (BP-PWA-OFFLINE-BOUNDARY-001): a signed private URL can never be a journey cache resource", () => {
    const leaky: PwaJourneyDeclaration = { ...TIMETABLE, cacheResources: [SIGNED] };
    const declared = [leaky];
    const admitted = [partitionOf(leaky)];

    expect(partitionViolations(declared, admitted)).toContainEqual({
      kind: "signed_cache_resource",
      journeyId: "timetable-view",
      resource: SIGNED,
    });
    expect(activeJourneys(declared, admitted)).toEqual([]);
  });

  it("Feature 27 FR-010 (BP-PWA-OFFLINE-BOUNDARY-001): an invalid partition exposes no cache or replay inventory", () => {
    const shared: PwaJourneyDeclaration = { ...NOTES, stores: [...TIMETABLE.stores] };
    const declared = [TIMETABLE, shared];
    const admitted = declared.map(partitionOf);

    const active = activeJourneys(declared, admitted);
    expect(active).toEqual([]);
    expect(cacheInventoryViolations([TIMETABLE.cacheResources[0]], active)).toEqual([
      TIMETABLE.cacheResources[0],
    ]);
    expect(
      replayInventory(
        [{ journeyId: "timetable-view", intentType: "staff_note.create", intentId: "i-1" }],
        declared,
        admitted,
      ),
    ).toEqual([]);
  });

  it("Feature 27 FR-010 (BP-PWA-OFFLINE-BOUNDARY-001): isSignedPrivateUrl recognises storage-sign and signed-query URLs", () => {
    expect(isSignedPrivateUrl(SIGNED)).toBe(true);
    expect(isSignedPrivateUrl("/api/v1/learners?expires=1&signature=x")).toBe(true);
    expect(isSignedPrivateUrl("/assets/timetable.abc123.js")).toBe(false);
    expect(isSignedPrivateUrl("/api/v1/learners?page=2")).toBe(false);
  });
});
