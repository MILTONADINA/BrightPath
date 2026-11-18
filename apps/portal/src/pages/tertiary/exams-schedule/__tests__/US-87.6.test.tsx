/**
 * US-87.6: schedule publication is all-or-nothing through one schedule-version
 * call with one intent, bounded to 100 slots.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/lib/api/backendApi", () => ({ backendApi: api }));

import { MAX_SLOTS_PER_VERSION, publishScheduleVersion } from "@/lib/api/tertiary-exams-schedule";

describe("US-87.6 atomic schedule publication", () => {
  beforeEach(() => api.post.mockReset());

  it("publishes the selected slots in one call with one intent", async () => {
    api.post.mockResolvedValue({ data: { success: true, data: { id: "sv1", schedule_version: 3, slot_count: 2 } } });
    const result = await publishScheduleVersion(["s1", "s2", "s1"], "intent-9");
    expect(api.post).toHaveBeenCalledTimes(1);
    const [url, body, config] = api.post.mock.calls[0];
    expect(url).toBe("/university/exams/schedule-versions");
    expect(body).toEqual({ slot_ids: ["s1", "s2"], intent_id: "intent-9" });
    expect(config.headers["Idempotency-Key"]).toBe("intent-9");
    expect(result.schedule_version).toBe(3);
  });

  it("refuses an empty or over-bound selection without calling the backend", async () => {
    await expect(publishScheduleVersion([], "i")).rejects.toBeInstanceOf(RangeError);
    const many = Array.from({ length: MAX_SLOTS_PER_VERSION + 1 }, (_, i) => `s${i}`);
    await expect(publishScheduleVersion(many, "i")).rejects.toBeInstanceOf(RangeError);
    expect(api.post).not.toHaveBeenCalled();
  });
});
