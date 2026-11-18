/**
 * US-87.7 (BP-BLUEPRINT-0569-AC-001): a slip is offered only for an approved
 * registration with a learner recipient, is issued by the backend with an
 * intent id, renders as an accessible document with recipient and
 * current-registration stamp, never uses payment wording, and an
 * arrangements request reads "Request received - not yet approved".
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderExamScreen, httpError } from "./test-harness";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/lib/api/backendApi", () => ({ backendApi: api }));

import ExamSlipPage, { ARRANGEMENT_RECEIVED } from "../ExamSlipPage";
import { SLIP_FORBIDDEN_WORDS, slipOfferable } from "@/lib/api/tertiary-exams-core";

const reg = (id: string, status: string, student: string | null = "stu-1") => ({
  id,
  exam_period_id: "p1",
  student_id: student,
  course_registration_id: "c1",
  status,
  period_version: 1,
  registered_instant: "2026-05-02T06:00:00Z",
  registered_local_time: "2026-05-02T09:00:00Z",
  clock_timezone: "Africa/Nairobi",
  created_at: "",
});

const slip = {
  id: "slip-1",
  registration_id: "r1",
  recipient_student_id: "stu-1",
  issued_instant: "2026-05-03T06:00:00Z",
  local_time: "2026-05-03T09:00:00Z",
  clock_timezone: "Africa/Nairobi",
  created_at: "",
};

describe("US-87.7 exam slips come from current decisions and never prove payment", () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
  });

  it("offers a slip only for approved registrations with a recipient", () => {
    expect(slipOfferable(reg("r1", "approved"))).toBe(true);
    expect(slipOfferable(reg("r1", "pending"))).toBe(false);
    expect(slipOfferable(reg("r1", "approved", null))).toBe(false);
  });

  it("a registration under review gets no slip action", async () => {
    api.get.mockResolvedValue({ data: [reg("r9", "pending")] });
    renderExamScreen(<ExamSlipPage />, "/tertiary/exams/slips?registration=r9");
    expect(await screen.findByText(/No approved registrations/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Issue slip" })).toBeNull();
  });

  it("issues a slip with an intent id and renders it without payment wording", async () => {
    api.get.mockResolvedValue({ data: [reg("r1", "approved")] });
    api.post.mockResolvedValue({ data: slip });
    renderExamScreen(<ExamSlipPage />, "/tertiary/exams/slips?registration=r1");
    fireEvent.click(await screen.findByRole("button", { name: "Issue slip" }));
    const doc = await screen.findByRole("article", { name: "Exam slip" });
    const [path, body, config] = api.post.mock.calls[0];
    expect(path).toBe("/university/exams/registrations/r1/slips");
    expect(Object.keys(body)).toEqual(["intent_id"]);
    expect(config.headers["Idempotency-Key"]).toBe(body.intent_id);
    expect(doc).toHaveTextContent("Your exam registration is confirmed.");
    expect(doc).toHaveTextContent("stu-1");
    expect(doc).toHaveTextContent("Current and approved when issued");
    const text = (doc.textContent ?? "").toLowerCase();
    for (const word of SLIP_FORBIDDEN_WORDS) {
      expect(text).not.toMatch(new RegExp(`\\b${word}\\b`));
    }
    expect(screen.getByRole("button", { name: "Print slip" })).toBeInTheDocument();
  });

  it("a backend refusal (not approved now) shows a conflict message and no slip", async () => {
    api.get.mockResolvedValue({ data: [reg("r1", "approved")] });
    api.post.mockRejectedValue(httpError(409, "STATE_CONFLICT"));
    renderExamScreen(<ExamSlipPage />, "/tertiary/exams/slips?registration=r1");
    fireEvent.click(await screen.findByRole("button", { name: "Issue slip" }));
    expect(await screen.findByText("This changed since you opened it")).toBeInTheDocument();
    expect(screen.queryByRole("article", { name: "Exam slip" })).toBeNull();
  });

  it("an arrangements request is recorded but shown as not approved", async () => {
    api.get.mockResolvedValue({ data: [reg("r1", "approved")] });
    api.post.mockResolvedValue({ data: { id: "ar1", registration_id: "r1", reason: "Extra time", requested_instant: "", local_time: "", clock_timezone: "Africa/Nairobi", created_at: "" } });
    renderExamScreen(<ExamSlipPage />, "/tertiary/exams/slips?registration=r1");
    fireEvent.change(await screen.findByLabelText("What is requested"), { target: { value: "Extra time" } });
    fireEvent.click(screen.getByRole("button", { name: "Record request" }));
    expect(await screen.findByText(ARRANGEMENT_RECEIVED)).toBeInTheDocument();
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [path, body] = api.post.mock.calls[0];
    expect(path).toBe("/university/exams/registrations/r1/arrangements");
    expect(body).toMatchObject({ reason: "Extra time" });
    expect(body.intent_id).toMatch(/^[0-9a-f-]{36}$/);
  });
});
