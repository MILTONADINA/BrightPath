/**
 * US-87.2 (BP-BLUEPRINT-0560-AC-001): exam periods show Draft/Published
 * badges, window boundaries in the school timezone with the period's own
 * inclusive/exclusive wording, and the supersession history. Publish, cancel
 * and supersede carry an intent id; a draft is labelled non-active.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderExamScreen } from "./test-harness";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/lib/api/backendApi", () => ({ backendApi: api }));

import ExamPeriodsPage from "../ExamPeriodsPage";
import { boundaryWording, groupPeriodLineages, periodActions } from "@/lib/api/tertiary-exams-core";
import { instantToSchoolLocal, schoolLocalToInstant } from "../SupersedePeriodDialog.helpers";

const base = {
  semester_id: null,
  start_date: null,
  end_date: null,
  period_key: "k1",
  window_opens_at: "2026-05-01T06:00:00Z",
  window_closes_at: "2026-05-15T06:00:00Z",
  window_start_inclusive: true,
  window_end_inclusive: false,
  superseded_at: null,
  created_at: "2026-04-01T00:00:00Z",
};
const v1 = { ...base, id: "p1", name: "Semester 1 exams", status: "superseded", version: 1, published_at: "2026-04-02T00:00:00Z", superseded_at: "2026-04-10T00:00:00Z" };
const v2 = { ...base, id: "p2", name: "Semester 1 exams", status: "published", version: 2, published_at: "2026-04-11T00:00:00Z" };
const draft = { ...base, id: "p3", period_key: "k2", name: "Supplementary exams", status: "draft", version: 1, published_at: null };

function mockReads() {
  api.get.mockImplementation((path: string) => {
    if (path === "/university/exams/clock") {
      return Promise.resolve({ data: { clock_timezone: "Africa/Nairobi", registered_instant: "", registered_local_time: "", calendar_id: "gregorian", clock_source: "server" } });
    }
    return Promise.resolve({ data: [v1, v2, draft] });
  });
}

describe("US-87.2 exam periods have explicit, versioned windows", () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
  });

  it("boundary wording follows the explicit inclusive/exclusive flags", () => {
    expect(boundaryWording("opens", true, "T")).toMatch(/exactly this time is accepted/);
    expect(boundaryWording("opens", false, "T")).toMatch(/just after T.*not accepted/);
    expect(boundaryWording("closes", true, "T")).toMatch(/still accepted/);
    expect(boundaryWording("closes", false, "T")).toMatch(/not accepted/);
  });

  it("groups versions by period key and keeps prior versions as history", () => {
    const lineages = groupPeriodLineages([v1, v2, draft] as never[]);
    const semester = lineages.find((l) => l.key === "k1");
    expect(semester?.current.id).toBe("p2");
    expect(semester?.history.map((p) => p.id)).toEqual(["p1"]);
  });

  it("offers publish only for drafts and supersede only for published periods", () => {
    expect(periodActions("draft")).toEqual({ publish: true, cancel: true, supersede: false });
    expect(periodActions("published")).toEqual({ publish: false, cancel: true, supersede: true });
    expect(periodActions("superseded")).toEqual({ publish: false, cancel: false, supersede: false });
  });

  it("converts school-local wall time to an instant across zones (round trip)", () => {
    expect(schoolLocalToInstant("2026-05-01T09:00", "Africa/Nairobi")).toBe("2026-05-01T06:00:00.000Z");
    expect(schoolLocalToInstant("2026-05-01T09:00", "Africa/Lagos")).toBe("2026-05-01T08:00:00.000Z");
    expect(instantToSchoolLocal("2026-05-01T06:00:00Z", "Africa/Nairobi")).toBe("2026-05-01T09:00");
  });

  it("renders badges, school-time window wording with zone and the history", async () => {
    mockReads();
    renderExamScreen(<ExamPeriodsPage />, "/tertiary/exams/periods");
    const card = await screen.findByTestId("exam-period-p2");
    expect(within(card).getAllByText("Published").length).toBeGreaterThan(0);
    expect(within(card).getAllByText(/Opens .*GMT\+3.*accepted/).length).toBeGreaterThan(0);
    expect(within(card).getAllByText(/Closes .*not accepted/).length).toBeGreaterThan(0);
    expect(within(card).getByText("Earlier versions (1)")).toBeInTheDocument();
    const draftCard = screen.getByTestId("exam-period-p3");
    expect(within(draftCard).getByText("Draft - not active")).toBeInTheDocument();
  });

  it("publishing a draft sends the intent as Idempotency-Key with no unknown body keys", async () => {
    mockReads();
    api.post.mockResolvedValue({ data: { ...draft, status: "published" } });
    renderExamScreen(<ExamPeriodsPage />, "/tertiary/exams/periods");
    const draftCard = await screen.findByTestId("exam-period-p3");
    fireEvent.click(within(draftCard).getByRole("button", { name: "Publish" }));
    fireEvent.click(screen.getByRole("button", { name: "Publish period" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [path, body, config] = api.post.mock.calls[0];
    expect(path).toBe("/university/exams/periods/p3/publish");
    expect(body).toEqual({});
    expect(config.headers["Idempotency-Key"]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("a retried publish after a failure reuses the same intent id", async () => {
    mockReads();
    api.post.mockRejectedValueOnce({ request: {} }).mockResolvedValueOnce({ data: draft });
    renderExamScreen(<ExamPeriodsPage />, "/tertiary/exams/periods");
    const draftCard = await screen.findByTestId("exam-period-p3");
    fireEvent.click(within(draftCard).getByRole("button", { name: "Publish" }));
    fireEvent.click(screen.getByRole("button", { name: "Publish period" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByRole("button", { name: "Publish period" })).not.toBeDisabled());
    fireEvent.click(screen.getByRole("button", { name: "Publish period" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    const first = api.post.mock.calls[0][2].headers["Idempotency-Key"];
    const second = api.post.mock.calls[1][2].headers["Idempotency-Key"];
    expect(second).toBe(first);
  });
});
