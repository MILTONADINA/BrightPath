/**
 * US-87.3 (BP-BLUEPRINT-0561-AC-001, BP-BLUEPRINT-0562-AC-001): the
 * registration queue shows state chips, the decision panel records a reason,
 * finance and accommodation are shown as handled separately, no payment or
 * diagnosis input exists, and attempts carry an intent id so a repeat
 * deduplicates while a later attempt is kept in history.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderExamScreen } from "./test-harness";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/lib/api/backendApi", () => ({ backendApi: api }));

import ExamRegistrationsPage from "../ExamRegistrationsPage";
import { registrationStatusLabel } from "@/lib/api/tertiary-exams-core";

const reg = (id: string, status: string) => ({
  id,
  exam_period_id: "p1",
  student_id: "s-" + id,
  course_registration_id: "c-" + id,
  status,
  period_version: 1,
  registered_instant: "2026-05-02T06:00:00Z",
  registered_local_time: "2026-05-02T09:00:00Z",
  clock_timezone: "Africa/Nairobi",
  created_at: "2026-05-02T06:00:00Z",
});

function mockReads(rows: unknown[]) {
  api.get.mockImplementation((path: string) => {
    if (path === "/university/exams/periods") return Promise.resolve({ data: [{ id: "p1", name: "Semester 1", version: 1 }] });
    return Promise.resolve({ data: rows });
  });
}

async function openFirst() {
  const table = await screen.findByRole("table", { name: "Exam registration queue" });
  const rows = within(table).getAllByRole("row");
  fireEvent.click(rows[1]);
  return screen.findByRole("region", { name: "Registration decision" });
}

describe("US-87.3 registration, finance, accommodation and sitting stay separate", () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
  });

  it("labels the non-approved initial state and every decision state in words", () => {
    expect(registrationStatusLabel("pending")).toBe("Under review");
    for (const s of ["approved", "denied", "cancelled", "expired", "corrected"]) {
      expect(registrationStatusLabel(s)).not.toBe("Unknown state");
    }
  });

  it("shows state chips and the separate finance indicator", async () => {
    mockReads([reg("r1", "pending"), reg("r2", "approved")]);
    renderExamScreen(<ExamRegistrationsPage />, "/tertiary/exams/registrations");
    expect(await screen.findByText("Under review")).toBeInTheDocument();
    expect(screen.getByText("Approved")).toBeInTheDocument();
    expect(screen.getAllByText("Finance: handled separately").length).toBeGreaterThan(0);
  });

  it("the decision panel has no payment or diagnosis input", async () => {
    mockReads([reg("r1", "pending")]);
    renderExamScreen(<ExamRegistrationsPage />, "/tertiary/exams/registrations");
    const panel = await openFirst();
    expect(within(panel).queryByLabelText(/pay|fee|diagnos|medical/i)).toBeNull();
    expect(within(panel).getByText(/does not record attendance, absence, deferral, script custody or a result/)).toBeInTheDocument();
  });

  it("records a decision with reason and intent id", async () => {
    mockReads([reg("r1", "pending")]);
    api.post.mockResolvedValue({ data: { id: "d1", registration_id: "r1", from_status: "pending", to_status: "denied", reason: "Not eligible", created_at: "" } });
    renderExamScreen(<ExamRegistrationsPage />, "/tertiary/exams/registrations");
    const panel = await openFirst();
    fireEvent.mouseDown(within(panel).getByLabelText("New state"));
    fireEvent.click(await screen.findByRole("option", { name: "Denied" }));
    fireEvent.change(within(panel).getAllByLabelText(/^Reason/)[0], { target: { value: "Not eligible" } });
    fireEvent.click(within(panel).getByRole("button", { name: "Record decision" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [path, body, config] = api.post.mock.calls[0];
    expect(path).toBe("/university/exams/registrations/r1/decisions");
    expect(body).toMatchObject({ to_status: "denied", reason: "Not eligible" });
    expect(Object.keys(body).sort()).toEqual(["intent_id", "reason", "to_status"]);
    expect(config.headers["Idempotency-Key"]).toBe(body.intent_id);
  });

  it("a replayed attempt is listed once; a later authorised attempt is kept", async () => {
    mockReads([reg("r1", "approved")]);
    const first = { id: "t1", registration_id: "r1", attempt_no: 2, attempt_kind: "supplementary", reason: "Sick", created_at: "" };
    const second = { id: "t2", registration_id: "r1", attempt_no: 3, attempt_kind: "retake", reason: "Failed", created_at: "" };
    api.post
      .mockResolvedValueOnce({ data: first })
      .mockResolvedValueOnce({ data: first })
      .mockResolvedValueOnce({ data: second });
    renderExamScreen(<ExamRegistrationsPage />, "/tertiary/exams/registrations");
    const panel = await openFirst();
    const reasonInputs = () => within(panel).getAllByLabelText(/^Reason/);
    const attemptReason = () => reasonInputs()[reasonInputs().length - 1];
    const texts = ["Sick", "Sick", "Failed"];
    for (let i = 0; i < texts.length; i += 1) {
      fireEvent.change(attemptReason(), { target: { value: texts[i] } });
      fireEvent.click(within(panel).getByRole("button", { name: "Record attempt" }));
      await waitFor(() => expect(api.post).toHaveBeenCalledTimes(i + 1));
      await waitFor(() => expect(attemptReason()).toHaveValue(""));
    }
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(3));
    const history = within(panel).getByRole("list", { name: "Attempt history" });
    expect(within(history).getAllByRole("listitem")).toHaveLength(2);
    for (const call of api.post.mock.calls) {
      expect(call[0]).toBe("/university/exams/registrations/r1/attempts");
      expect(call[1].intent_id).toMatch(/^[0-9a-f-]{36}$/);
    }
  });

  it("an empty queue shows the empty state", async () => {
    mockReads([]);
    renderExamScreen(<ExamRegistrationsPage />, "/tertiary/exams/registrations");
    expect(await screen.findByText("No exams in this period")).toBeInTheDocument();
  });
});
