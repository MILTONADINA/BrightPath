/**
 * US-87.5: exact seat reservations and the invigilator lifecycle. The UI offers
 * only transitions the backend lifecycle allows; every write carries an intent.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/lib/api/backendApi", () => ({ backendApi: api }));

import {
  allowedTransitions,
  isReplaceable,
  reserveSeat,
  ScheduleApiError,
} from "@/lib/api/tertiary-exams-schedule";

describe("US-87.5 seats and invigilator lifecycle", () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
  });

  it("offers only lifecycle-permitted transitions", () => {
    expect(allowedTransitions("offered")).toEqual(["assigned", "declined", "cancelled"]);
    expect(allowedTransitions("confirmed")).toEqual(["cancelled"]);
    expect(allowedTransitions("declined")).toEqual([]);
    expect(allowedTransitions("unknown-state")).toEqual([]);
  });

  it("only live assignments can be replaced", () => {
    expect(isReplaceable("assigned")).toBe(true);
    expect(isReplaceable("cancelled")).toBe(false);
    expect(isReplaceable("replaced")).toBe(false);
  });

  it("a seat reservation sends the intent as body intent_id and Idempotency-Key", async () => {
    api.post.mockResolvedValue({ data: { id: "r1" } });
    await reserveSeat("slot-1", "reg-1", 4, "intent-1");
    const [, body, config] = api.post.mock.calls[0];
    expect(body.intent_id).toBe("intent-1");
    expect(config.headers["Idempotency-Key"]).toBe("intent-1");
  });

  it("a taken seat surfaces as a conflict error", async () => {
    api.post.mockRejectedValue({
      response: { status: 409, data: { success: false, error: { code: "EXAM.SEAT.TAKEN", message: "taken" } }, headers: {} },
    });
    const err = await reserveSeat("slot-1", "reg-1", 4, "intent-2").catch((e) => e);
    expect(err).toBeInstanceOf(ScheduleApiError);
    expect((err as ScheduleApiError).kind).toBe("conflict");
  });
});
