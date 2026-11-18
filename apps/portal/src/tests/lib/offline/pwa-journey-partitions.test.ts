import { describe, expect, it, vi } from "vitest";
import type { PwaJourneyPartition } from "@/lib/offline/portal-offline-custody";
import {
  PWA_JOURNEY_DECLARATIONS,
  activeJourneys,
  journeyNamespacePrefix,
  journeyStoreName,
  partitionViolations,
  purgeJourneyStores,
  replayInventory,
  type PwaJourneyDeclaration,
  type PwaJourneyDraft,
} from "@/lib/offline/pwa-journey-partitions";

const SIGNED = "https://x.supabase.co/storage/v1/object/sign/docs/a.pdf?token=abc";

const timetable: PwaJourneyDeclaration = {
  journeyId: "timetable-view",
  stores: ["timetable-projection"],
  intentTypes: [],
  projectionTypes: ["TimetableWeek"],
  cacheResources: ["/assets/timetable.abc123.js"],
  retention: { kind: "max_age", maxAgeHours: 24 },
  purgeOn: ["sign_out", "revocation", "profile_withdrawal"],
};

const notes: PwaJourneyDeclaration = {
  journeyId: "staff-note",
  stores: ["note-intents"],
  intentTypes: ["staff_note.create"],
  projectionTypes: [],
  cacheResources: [],
  retention: { kind: "session" },
  purgeOn: ["sign_out", "revocation", "profile_withdrawal"],
};

const partitionOf = (j: PwaJourneyDeclaration): PwaJourneyPartition => ({
  journeyId: j.journeyId,
  stores: j.stores,
  intentTypes: j.intentTypes,
  cacheResources: j.cacheResources,
});

const scope = { principalId: "p-a", tenantId: "t-1", organizationId: "o-1" };

describe("FR-009 PWA journey partitions", () => {
  it("FR-009 release 1 declares no journey and the empty set is valid", () => {
    expect(PWA_JOURNEY_DECLARATIONS).toEqual([]);
    expect(partitionViolations()).toEqual([]);
    expect(activeJourneys()).toEqual([]);
  });

  it("FR-009 a store shared across journeys is rejected", () => {
    const shared: PwaJourneyDeclaration = { ...notes, stores: ["timetable-projection"] };
    expect(partitionViolations([timetable, shared], [])).toContainEqual({
      kind: "shared_store",
      store: "timetable-projection",
      journeys: ["timetable-view", "staff-note"],
    });
  });

  it("FR-009 a cache resource shared across journeys is rejected", () => {
    const shared: PwaJourneyDeclaration = { ...notes, cacheResources: timetable.cacheResources };
    expect(partitionViolations([timetable, shared], []).map((v) => v.kind)).toContain(
      "shared_cache_resource",
    );
  });

  it("FR-009 a journey with no retention or purge rule is rejected", () => {
    const bare: PwaJourneyDraft = partitionOf(notes);
    const kinds = partitionViolations([bare], []).map((v) => v.kind);
    expect(kinds).toContain("missing_retention");
    expect(kinds.filter((k) => k === "missing_purge_rule")).toHaveLength(3);
    const zeroAge: PwaJourneyDraft = { ...timetable, retention: { kind: "max_age", maxAgeHours: 0 } };
    expect(partitionViolations([zeroAge], []).map((v) => v.kind)).toContain("missing_retention");
  });

  it("FR-009 an admitted journey without a declaration fails closed", () => {
    const admitted = [partitionOf(notes)];
    expect(partitionViolations([], admitted)).toEqual([
      { kind: "undeclared_admitted_journey", journeyId: "staff-note" },
    ]);
    expect(activeJourneys([], admitted)).toEqual([]);
  });

  it("FR-009 stores are namespaced per journey and keyed to principal, tenant and school", () => {
    const a = journeyStoreName("staff-note", "note-intents", scope);
    const b = journeyStoreName("staff-note", "note-intents", { ...scope, principalId: "p-b" });
    const otherSchool = journeyStoreName("staff-note", "note-intents", { ...scope, organizationId: "o-2" });
    expect(a).not.toBeNull();
    expect(new Set([a, b, otherSchool]).size).toBe(3);
    expect(a?.startsWith(journeyNamespacePrefix("staff-note"))).toBe(true);
    expect(journeyStoreName("staff-note", "note-intents", { ...scope, organizationId: "" })).toBeNull();
  });

  it("FR-009 purge is a no-op while PWA mode is off", async () => {
    const purge = vi.fn(async () => undefined);
    expect(await purgeJourneyStores("sign_out", scope, { declarations: [notes], admitted: [], purge })).toEqual([]);
    expect(await purgeJourneyStores("sign_out")).toEqual([]);
    expect(purge).not.toHaveBeenCalled();
  });

  it("FR-009 sign-out purges each admitted journey's own stores only", async () => {
    const purge = vi.fn(async () => undefined);
    const admitted = [partitionOf(notes), partitionOf(timetable)];
    const purged = await purgeJourneyStores("sign_out", scope, {
      declarations: [notes, timetable],
      admitted,
      purge,
    });
    expect(purged).toEqual(["staff-note", "timetable-view"]);
    expect(purge).toHaveBeenCalledWith(
      [
        journeyStoreName("staff-note", "note-intents", scope),
        journeyStoreName("timetable-view", "timetable-projection", scope),
      ],
      [],
    );
    await purgeJourneyStores("revocation", undefined, { declarations: [notes], admitted, purge });
    expect(purge).toHaveBeenLastCalledWith([], [journeyNamespacePrefix("staff-note")]);
  });
});

describe("US-27.3 PWA fallback keeps only the approved projection or intent per journey", () => {
  const admitted = [partitionOf(notes), partitionOf(timetable)];
  const intents = [
    { journeyId: "staff-note", intentType: "staff_note.create", intentId: "i-1" },
    { journeyId: "staff-note", intentType: "http.post", intentId: "i-2" },
    { journeyId: "fees", intentType: "fee.pay", intentId: "i-3" },
    { journeyId: "staff-note", intentType: "staff_note.create", intentId: "i-4", url: SIGNED },
  ];

  it("US-27.3 the replay inventory lists only the admitted journey's declared intents", () => {
    expect(replayInventory(intents, [notes, timetable], admitted).map((i) => i.intentId)).toEqual(["i-1"]);
  });

  it("US-27.3 with PWA mode off the replay inventory is empty", () => {
    expect(replayInventory(intents)).toEqual([]);
    expect(replayInventory(intents, [notes], [])).toEqual([]);
  });

  it("US-27.3 a signed private file URL can never be a journey cache resource", () => {
    const leaky: PwaJourneyDeclaration = { ...timetable, cacheResources: [SIGNED] };
    expect(partitionViolations([leaky], [partitionOf(leaky)])).toContainEqual({
      kind: "signed_cache_resource",
      journeyId: "timetable-view",
      resource: SIGNED,
    });
    expect(activeJourneys([leaky], [partitionOf(leaky)])).toEqual([]);
  });

  it("US-27.3 invalid partitions admit nothing to the replay inventory", () => {
    const shared: PwaJourneyDeclaration = { ...notes, stores: timetable.stores };
    expect(replayInventory(intents, [shared, timetable], [partitionOf(shared), partitionOf(timetable)])).toEqual(
      [],
    );
  });
});
