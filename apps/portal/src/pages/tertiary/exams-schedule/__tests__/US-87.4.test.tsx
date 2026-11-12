/**
 * US-87.4: the timetable builder names each conflict cause and venue evidence
 * gates schedulability. Presentation-only; the backend revalidates at publish.
 */
import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/api/backendApi", () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));

import {
  describeVenue,
  detectSlotConflicts,
  hasBlockingConflict,
  type ExamComponentRow,
  type ExamVenueRow,
  type TimetableSlotRow,
} from "@/lib/api/tertiary-exams-schedule";

const now = new Date("2026-06-01T00:00:00Z");
const evidence = (kind: string, until: string) => ({
  id: `e-${kind}`,
  evidence_kind: kind,
  evidence_ref: "ref",
  valid_from: "2026-01-01T00:00:00Z",
  valid_until: until,
  withdrawn_at: null,
});
const fullEvidence = ["accessibility", "safety_inspection", "power", "equipment"].map((k) =>
  evidence(k, "2026-12-31T00:00:00Z"),
);
const venue: ExamVenueRow = { id: "v1", venue_name: "Hall A", capacity: 50, location: null, is_active: true, evidence: fullEvidence };
const component: ExamComponentRow = { id: "c1", exam_period_id: "p1", course_offering_id: "o1", component_key: "paper1", name: "Paper 1", version: 1 };
const slot = (over: Partial<TimetableSlotRow>): TimetableSlotRow => ({
  id: "s1",
  exam_period_id: "p1",
  course_offering_id: "o1",
  exam_venue_id: "v1",
  component_id: "c1",
  exam_mode: "in_person",
  exam_date: null,
  start_time: null,
  end_time: null,
  school_timezone: "Africa/Nairobi",
  start_instant: "2026-06-10T06:00:00Z",
  end_instant: "2026-06-10T09:00:00Z",
  published_at: null,
  ...over,
});

describe("US-87.4 timetable conflicts and venue evidence", () => {
  it("a well-formed slot has no conflicts", () => {
    expect(detectSlotConflicts([slot({})], [component], [venue], now)).toEqual([]);
  });

  it("names interval, component and venue causes", () => {
    const causes = detectSlotConflicts(
      [slot({ id: "a", start_instant: null }), slot({ id: "b", component_id: "zz", exam_venue_id: null })],
      [component],
      [venue],
      now,
    ).map((c) => `${c.slotId}:${c.cause}`);
    expect(causes).toContain("a:missing_interval");
    expect(causes).toContain("b:unknown_component");
    expect(causes).toContain("b:missing_venue");
  });

  it("flags a component bound to a different offering and duplicate components", () => {
    const conflicts = detectSlotConflicts(
      [slot({ id: "a", course_offering_id: "o2" }), slot({ id: "b", start_instant: "2026-06-11T06:00:00Z", end_instant: "2026-06-11T09:00:00Z" })],
      [component],
      [venue],
      now,
    );
    expect(conflicts.some((c) => c.slotId === "a" && c.cause === "component_offering_mismatch")).toBe(true);
    expect(conflicts.some((c) => c.slotId === "b" && c.cause === "duplicate_component" && c.relatedSlotId === "a")).toBe(true);
  });

  it("detects venue double-booking as blocking", () => {
    const c2 = { ...component, id: "c2", course_offering_id: "o2" };
    const conflicts = detectSlotConflicts(
      [slot({ id: "a" }), slot({ id: "b", component_id: "c2", course_offering_id: "o2" })],
      [component, c2],
      [venue],
      now,
    );
    expect(conflicts.find((c) => c.cause === "venue_overlap")?.slotId).toBe("b");
    expect(hasBlockingConflict("b", conflicts)).toBe(true);
  });

  it("treats a venue with unreadable evidence as unschedulable (deny by default)", () => {
    const status = describeVenue({ ...venue, evidence: undefined }, now);
    expect(status.schedulable).toBe(false);
    expect(status.evidenceReadable).toBe(false);
  });

  it("missing evidence kind blocks; near expiry warns", () => {
    const missingPower = describeVenue({ ...venue, evidence: fullEvidence.filter((e) => e.evidence_kind !== "power") }, now);
    expect(missingPower.schedulable).toBe(false);
    expect(missingPower.reason).toMatch(/Power/);
    const expiring = describeVenue(
      { ...venue, evidence: [...fullEvidence.filter((e) => e.evidence_kind !== "equipment"), evidence("equipment", "2026-06-05T00:00:00Z")] },
      now,
    );
    expect(expiring.schedulable).toBe(true);
    expect(expiring.kinds.find((k) => k.kind === "equipment")?.state).toBe("expiring");
  });

  it("nominal capacity never overrides an inactive venue", () => {
    expect(describeVenue({ ...venue, is_active: false }, now).schedulable).toBe(false);
  });
});
