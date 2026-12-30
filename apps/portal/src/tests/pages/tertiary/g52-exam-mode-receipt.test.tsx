/**
 * G5.2 / INV-VERIFY-191 (tertiary exams core, feature 87): every exam-core
 * save shows its failure through `ExamMutationResult`. Driven through an exam
 * mode decision (US-87.1): no answer, an abort, a 408 or any 5xx without a
 * release code is "Not confirmed" (never "Not switched on yet" or "Something
 * went wrong") and the retry reuses the intent id and Idempotency-Key; a coded
 * 409 keeps its refusal copy. Real page, hooks and API client; only the HTTP
 * client is mocked.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderExamScreen } from "@/pages/tertiary/exams/__tests__/test-harness";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/lib/api/backendApi", () => ({ backendApi: api }));

import ExamModesPage from "@/pages/tertiary/exams/ExamModesPage";

const WRITTEN = { id: "a1", exam_mode: "written", activation_version: 1, status: "approved",
  authority_ref: "SENATE-12", reason: "Approved by senate", created_at: "2026-11-01T08:00:00Z" };
const ORAL = { data: { ...WRITTEN, id: "a3", exam_mode: "oral" } };
const UNKNOWN = /We could not confirm whether this was saved/;
const answered = (status: number, data: unknown) =>
  Object.assign(new Error("answered"), { response: { status, data, headers: {} } });
const keyOf = (n: number) => (api.post.mock.calls[n][2] as { headers: Record<string, string> }).headers["Idempotency-Key"];

async function approveOral() {
  renderExamScreen(<ExamModesPage />, "/tertiary/exams/modes");
  fireEvent.click(within(await screen.findByTestId("exam-mode-oral")).getByRole("button", { name: "Approve" }));
  fireEvent.change(screen.getByLabelText(/Approval reference/), { target: { value: "SENATE-13" } });
  fireEvent.change(screen.getByLabelText(/^Reason/), { target: { value: "Oral pilot" } });
  fireEvent.click(screen.getByRole("button", { name: "Record decision" }));
}

describe("G5.2 exam mode decision: recorded only with the server receipt", () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    api.get.mockResolvedValue({ data: [WRITTEN] });
  });

  it.each([
    ["a network error (no answer)", Object.assign(new Error("Network Error"), { code: "ERR_NETWORK" })],
    ["an aborted request", Object.assign(new Error("canceled"), { code: "ECONNABORTED" })],
    ["a 408 request timeout", answered(408, { error: { code: "REQUEST_TIMEOUT" } })],
    ["a coded 500", answered(500, { error: { code: "INTERNAL_ERROR" } })],
    ["a bare 502 from the gateway", answered(502, "<html>")],
    ["a bare 503", answered(503, "")],
    ["a 504 gateway timeout", answered(504, "")],
  ])("%s after a decision is \"not confirmed\" and the retry reuses the intent", async (_l, failure) => {
    api.post.mockRejectedValueOnce(failure).mockResolvedValueOnce(ORAL);
    await approveOral();
    expect(await screen.findByText(UNKNOWN)).toBeInTheDocument();
    expect(screen.queryByText(/Not switched on yet|Something went wrong/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Record decision" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(api.post.mock.calls[1][1].intent_id).toBe(api.post.mock.calls[0][1].intent_id);
    expect(keyOf(1)).toBe(keyOf(0));
  });

  it.each([
    ["a coded 409", answered(409, { error: { code: "EXAM.MODE.VERSION_CONFLICT" } }), /This changed since you opened it/],
    ["a coded 503 release refusal", answered(503, { error: { code: "RELEASE_AUTHORITY_UNAVAILABLE" } }), /Not switched on yet/],
  ])("%s keeps its refusal copy, never \"not confirmed\"", async (_l, failure, copy) => {
    api.post.mockRejectedValueOnce(failure);
    await approveOral();
    expect(await screen.findByText(copy)).toBeInTheDocument();
    expect(screen.queryByText(UNKNOWN)).not.toBeInTheDocument();
  });
});
