/**
 * US-87.8: seat-plan proposals are diffed against the prior version, the
 * accommodation projection carries only operational adjustments, and
 * restrictions are scoped to the exam sitting only.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/lib/api/backendApi", () => ({ backendApi: api }));

import {
  diffSeatPlans,
  ELIGIBILITY_RULE_REFS,
  listSlotAccommodations,
  recordRestriction,
} from "@/lib/api/tertiary-exams-schedule";

const seat = (id: string, reg: string, n: number) => ({ id, kind: "seat", registration_id: reg, seat_number: n, staff_id: null });

describe("US-87.8 seat plans, accommodations and eligibility", () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
  });

  it("diffs added, removed and moved seats", () => {
    const diff = diffSeatPlans([seat("1", "a", 1), seat("2", "b", 2)], [seat("3", "a", 5), seat("4", "c", 3)]);
    expect(diff.added.map((i) => i.registration_id)).toEqual(["c"]);
    expect(diff.removed.map((i) => i.registration_id)).toEqual(["b"]);
    expect(diff.moved[0].after.seat_number).toBe(5);
    expect(diff.unchanged).toBe(0);
  });

  it("drops any accommodation field beyond the three operational adjustments", async () => {
    api.get.mockResolvedValue({
      data: [{ registration_id: "r1", seat_number: 1, status: "approved", decision_version: 2, operational_adjustments: ["extra_time", "diagnosis:x", "scribe"], diagnosis: "secret" }],
    });
    const rows = await listSlotAccommodations("slot-1");
    expect(rows[0].operational_adjustments).toEqual(["extra_time", "scribe"]);
    expect(rows[0]).not.toHaveProperty("diagnosis");
  });

  it("policy rules are decision references only (no debt or threshold rule)", () => {
    expect(ELIGIBILITY_RULE_REFS.every((r) => r.endsWith("_decision"))).toBe(true);
  });

  it("a restriction is always scoped to the exam sitting only", async () => {
    api.post.mockResolvedValue({ data: { id: "x" } });
    await recordRestriction("reg-1", { notice_text: "n", approval_ref: "APR-1" }, "intent-3");
    const [, body] = api.post.mock.calls[0];
    expect(body.scope).toBe("exam_sitting_only");
    expect(body.intent_id).toBe("intent-3");
  });
});
