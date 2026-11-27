/**
 * US-87.1 (BP-BLUEPRINT-0558-AC-001): each examination mode is shown and
 * decided independently. Written approved does not make oral, digital or
 * practical look approved; an unrecorded mode is "Not approved"; a decision
 * changes one mode only and carries an intent id; a 403 renders the
 * non-disclosing denied state.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderExamScreen, httpError } from "./test-harness";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/lib/api/backendApi", () => ({ backendApi: api }));

import ExamModesPage from "../ExamModesPage";
import { latestModeStatus } from "@/lib/api/tertiary-exams-core";

const writtenApproved = {
  id: "a1",
  exam_mode: "written",
  activation_version: 1,
  status: "approved",
  authority_ref: "SENATE-12",
  reason: "Approved by senate",
  created_at: "2026-11-01T08:00:00Z",
};

describe("US-87.1 exam modes are gated one by one", () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
  });

  it("latestModeStatus never lets another mode borrow written approval", () => {
    const rows = [writtenApproved] as never[];
    expect(latestModeStatus(rows, "written").status).toBe("approved");
    for (const mode of ["oral", "digital", "practical", "competency", "external", "take_home"] as const) {
      expect(latestModeStatus(rows, mode).status).toBe("not_approved");
    }
  });

  it("uses the highest activation version as the current state", () => {
    const withdrawn = { ...writtenApproved, id: "a2", activation_version: 2, status: "withdrawn" };
    expect(latestModeStatus([writtenApproved, withdrawn] as never[], "written").status).toBe("withdrawn");
  });

  it("renders a text + icon badge per mode with only written approved", async () => {
    api.get.mockResolvedValue({ data: [writtenApproved] });
    renderExamScreen(<ExamModesPage />, "/tertiary/exams/modes");
    const written = await screen.findByTestId("exam-mode-written");
    expect(within(written).getByText("Approved")).toBeInTheDocument();
    for (const mode of ["oral", "digital", "practical"]) {
      expect(within(screen.getByTestId(`exam-mode-${mode}`)).getByText("Not approved")).toBeInTheDocument();
    }
    expect(api.get).toHaveBeenCalledWith("/university/exams/modes", expect.anything());
  });

  it("approving oral posts one mode with an intent id in body and Idempotency-Key header", async () => {
    api.get.mockResolvedValue({ data: [writtenApproved] });
    api.post.mockResolvedValue({ data: { ...writtenApproved, id: "a3", exam_mode: "oral" } });
    renderExamScreen(<ExamModesPage />, "/tertiary/exams/modes");
    const oral = await screen.findByTestId("exam-mode-oral");
    fireEvent.click(within(oral).getByRole("button", { name: "Approve" }));
    fireEvent.change(screen.getByLabelText(/Approval reference/), { target: { value: "SENATE-13" } });
    fireEvent.change(screen.getByLabelText(/^Reason/), { target: { value: "Oral pilot" } });
    fireEvent.click(screen.getByRole("button", { name: "Record decision" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [path, body, config] = api.post.mock.calls[0];
    expect(path).toBe("/university/exams/modes");
    expect(body).toMatchObject({ exam_mode: "oral", decision: "approve", authority_ref: "SENATE-13" });
    expect(body.intent_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(config.headers["Idempotency-Key"]).toBe(body.intent_id);
  });

  it("a refused decision (deny-all capabilities) shows the non-disclosing denied state", async () => {
    api.get.mockResolvedValue({ data: [] });
    api.post.mockRejectedValue(httpError(403, "AUTH.FORBIDDEN"));
    renderExamScreen(<ExamModesPage />, "/tertiary/exams/modes");
    const oral = await screen.findByTestId("exam-mode-oral");
    fireEvent.click(within(oral).getByRole("button", { name: "Approve" }));
    fireEvent.change(screen.getByLabelText(/Approval reference/), { target: { value: "X" } });
    fireEvent.change(screen.getByLabelText(/^Reason/), { target: { value: "Y" } });
    fireEvent.click(screen.getByRole("button", { name: "Record decision" }));
    expect(await screen.findAllByText("You cannot use this page")).not.toHaveLength(0);
    expect(screen.queryByText(/AUTH\.FORBIDDEN/)).toBeNull();
  });

  it("a list failure shows a typed error with the support reference", async () => {
    api.get.mockRejectedValue(httpError(500, "INTERNAL", "req-87-1"));
    renderExamScreen(<ExamModesPage />, "/tertiary/exams/modes");
    expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
    expect(screen.getByText(/req-87-1/)).toBeInTheDocument();
  });
});
