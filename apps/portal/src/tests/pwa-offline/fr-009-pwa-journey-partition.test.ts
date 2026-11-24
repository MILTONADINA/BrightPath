/**
 * Feature 27 FR-009 (BP-PWA-OFFLINE-BOUNDARY-001), US-27.3.
 *
 * PWA offline support is supplemental and partitioned by approved journey:
 * each admitted journey declares its own IndexedDB stores, projection and
 * intent types, retention and purge rules, and no store is shared across
 * journeys. Release 1 (O-27-2) admits no PWA journey, so every positive
 * branch here is proved with constructed declarations; the shipped default
 * is proved empty and fail-closed.
 */
import { describe, expect, it, vi } from "vitest";
import type { PwaJourneyPartition } from "@/lib/offline/portal-offline-custody";
import {
  PWA_JOURNEY_DECLARATIONS,
  REQUIRED_PURGE_TRIGGERS,
  activeJourneys,
  journeyNamespacePrefix,
  journeyStoreName,
  partitionViolations,
  purgeJourneyStores,
  type PwaJourneyDeclaration,
  type PwaJourneyDraft,
} from "@/lib/offline/pwa-journey-partitions";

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
  cacheResources: [],
  retention: { kind: "session" },
  purgeOn: ["sign_out", "revocation", "profile_withdrawal"],
};

const partitionOf = (journey: PwaJourneyDeclaration): PwaJourneyPartition => ({
  journeyId: journey.journeyId,
  stores: journey.stores,
  intentTypes: journey.intentTypes,
  cacheResources: journey.cacheResources,
});

const SCOPE = { principalId: "principal-a", tenantId: "tenant-1", organizationId: "school-1" };

describe("Feature 27 FR-009 (BP-PWA-OFFLINE-BOUNDARY-001) PWA journeys are partitioned", () => {
  it("Feature 27 FR-009 (BP-PWA-OFFLINE-BOUNDARY-001): release 1 declares no journey, so no partition is active", () => {
    expect(PWA_JOURNEY_DECLARATIONS).toEqual([]);
    expect(partitionViolations()).toEqual([]);
    expect(activeJourneys()).toEqual([]);
  });

  it("Feature 27 FR-009 (BP-PWA-OFFLINE-BOUNDARY-001): an admitted journey activates only its own declaration", () => {
    const admitted = [partitionOf(TIMETABLE), partitionOf(NOTES)];

    expect(partitionViolations([TIMETABLE, NOTES], admitted)).toEqual([]);
    expect(activeJourneys([TIMETABLE, NOTES], admitted).map((j) => j.journeyId)).toEqual([
      "timetable-view",
      "staff-note",
    ]);
    for (const journey of activeJourneys([TIMETABLE, NOTES], admitted)) {
      expect(journey.stores.length).toBeGreaterThan(0);
      expect(journey.projectionTypes.length + journey.intentTypes.length).toBeGreaterThan(0);
      expect(journey.retention).toBeDefined();
      for (const trigger of REQUIRED_PURGE_TRIGGERS) {
        expect(journey.purgeOn).toContain(trigger);
      }
    }
  });

  it("Feature 27 FR-009 (BP-PWA-OFFLINE-BOUNDARY-001): a store shared across journeys admits neither journey", () => {
    const shared: PwaJourneyDeclaration = { ...NOTES, stores: [...TIMETABLE.stores] };
    const declared = [TIMETABLE, shared];
    const admitted = [partitionOf(TIMETABLE), partitionOf(shared)];

    expect(partitionViolations(declared, admitted)).toContainEqual({
      kind: "shared_store",
      store: "timetable-projection",
      journeys: ["timetable-view", "staff-note"],
    });
    expect(activeJourneys(declared, admitted)).toEqual([]);
  });

  it("Feature 27 FR-009 (BP-PWA-OFFLINE-BOUNDARY-001): a journey without retention or a required purge rule is rejected", () => {
    const bare: PwaJourneyDraft = partitionOf(NOTES);

    const kinds = partitionViolations([bare], [partitionOf(NOTES)]).map((violation) => violation.kind);
    expect(kinds).toContain("missing_retention");
    expect(kinds.filter((kind) => kind === "missing_purge_rule")).toHaveLength(
      REQUIRED_PURGE_TRIGGERS.length,
    );

    const zeroAge: PwaJourneyDeclaration = { ...TIMETABLE, retention: { kind: "max_age", maxAgeHours: 0 } };
    expect(partitionViolations([zeroAge], [partitionOf(TIMETABLE)]).map((v) => v.kind)).toContain(
      "missing_retention",
    );
    expect(activeJourneys([zeroAge], [partitionOf(TIMETABLE)])).toEqual([]);
  });

  it("Feature 27 FR-009 (BP-PWA-OFFLINE-BOUNDARY-001): each journey's stores are namespaced and bound to principal, tenant and school", () => {
    const timetable = journeyStoreName("timetable-view", "timetable-projection", SCOPE);
    const notes = journeyStoreName("staff-note", "note-intents", SCOPE);
    const otherPrincipal = journeyStoreName("staff-note", "note-intents", {
      ...SCOPE,
      principalId: "principal-b",
    });
    const otherSchool = journeyStoreName("staff-note", "note-intents", {
      ...SCOPE,
      organizationId: "school-2",
    });

    expect(timetable).not.toBeNull();
    expect(notes).not.toBeNull();
    expect(new Set([timetable, notes, otherPrincipal, otherSchool]).size).toBe(4);
    expect(timetable?.startsWith(journeyNamespacePrefix("timetable-view"))).toBe(true);
    expect(timetable?.startsWith(journeyNamespacePrefix("staff-note"))).toBe(false);
    expect(journeyStoreName("staff-note", "note-intents", { ...SCOPE, organizationId: "" })).toBeNull();
    expect(journeyStoreName("staff-note", "note-intents", { ...SCOPE, tenantId: "" })).toBeNull();
  });

  it("Feature 27 FR-009 (BP-PWA-OFFLINE-BOUNDARY-001): sign-out purges the declared journeys' own stores, never a foreign journey's", async () => {
    const purge = vi.fn(async () => undefined);
    const admitted = [partitionOf(TIMETABLE), partitionOf(NOTES)];

    const purged = await purgeJourneyStores("sign_out", SCOPE, {
      declarations: [TIMETABLE, NOTES],
      admitted,
      purge,
    });

    expect(purged).toEqual(["timetable-view", "staff-note"]);
    expect(purge).toHaveBeenCalledTimes(1);
    expect(purge).toHaveBeenCalledWith(
      [
        journeyStoreName("timetable-view", "timetable-projection", SCOPE),
        journeyStoreName("staff-note", "note-intents", SCOPE),
      ],
      [],
    );
  });

  it("Feature 27 FR-009 (BP-PWA-OFFLINE-BOUNDARY-001): with PWA mode off no journey store is purged or admitted", async () => {
    const purge = vi.fn(async () => undefined);

    expect(await purgeJourneyStores("sign_out", SCOPE, { declarations: [NOTES], admitted: [], purge })).toEqual(
      [],
    );
    expect(await purgeJourneyStores("sign_out", SCOPE, { declarations: [NOTES], purge })).toEqual([]);
    expect(purge).not.toHaveBeenCalled();
  });
});
