/**
 * BPB-LMS-ASSIGNMENT-MODEL D4 joined journey (feature 65): author, publish, then try to
 * change the due window of a published assignment from the Assignments Dashboard. The
 * backend is mocked at the HTTP client with the responses the real services return; the
 * dashboard, authoring form, policy fields, publish panel and extension form are real.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const post = vi.fn();
const patch = vi.fn();
vi.mock("@/lib/api/backendApi", () => ({
  backendApi: { post: (...a: unknown[]) => post(...a), patch: (...a: unknown[]) => patch(...a), get: vi.fn() },
}));
vi.mock("@/hooks/useOnlineStatus", () => ({ useOnlineStatus: () => true }));
vi.mock("@/hooks/useCapabilities", () => ({ useCapabilities: () => ({ canAccessRoute: () => true }) }));
vi.mock("@/hooks/useAssignments", () => ({
  useTeacherAssignments: () => ({ data: [], isLoading: false, error: null }),
}));
vi.mock("@/components/shared/PageHeader", () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
// The anchor option lists are school-scoped backend reads; the chooser is replaced by one
// that picks class 7A + Mathematics of the caller's school (anchor rules: 0634).
vi.mock("@/components/lms/assignment-model/AnchorChooser.helpers", () => ({
  EMPTY_ANCHOR: { kind: "class_subject", course_offering_id: "", class_id: "", subject_id: "" },
  toAnchorInput: (d: { class_id: string; subject_id: string }) =>
    d.class_id && d.subject_id ? { kind: "class_subject", class_id: d.class_id, subject_id: d.subject_id } : null,
}));
vi.mock("@/components/lms/assignment-model/AnchorChooser", () => ({
  AnchorChooser: ({ onChange, disabled }: { onChange: (v: unknown) => void; disabled?: boolean }) => (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onChange({ kind: "class_subject", course_offering_id: "", class_id: "cl-7a", subject_id: "sub-maths" })}
    >
      Use 7A Mathematics
    </button>
  ),
}));

import AssignmentsDashboard from "@/pages/lms/AssignmentsDashboard";

const ID = "11111111-1111-4111-8111-111111111111";
const row = (over: Record<string, unknown>) => ({
  id: ID, course_offering_id: null, subject_id: "sub-maths", class_id: "cl-7a", organization_id: "school-x",
  title: "Forces", description: "Homework", instructions: null, anchor_kind: "class_subject", assignment_version: 1,
  lifecycle_state: "draft", policy_version: null, submission_format: "text_entry",
  created_at: "2026-11-01T00:00:00.000Z", updated_at: "2026-11-01T00:00:00.000Z", ...over,
});
const policyV1 = {
  id: "pol-1", assignment_id: ID, version: 1, kind: "publish", supersedes_version: null, reason: null, max_score: "20",
  score_unit: "points", score_precision: 0, due_local: "2026-11-20T14:00", due_instant: "2026-11-20T11:00:00.000Z",
  tz_name: "Africa/Nairobi", tz_calendar_version: "2026a", component_ref: null, component_weight: null,
  submission_format: "text_entry", text_max_chars: null, attempts_allowed: 1, file_policy: null,
  accommodation_rule_ref: "acc-v1", extension_rule_ref: "ext-v1", lateness_rule_ref: "none",
  correction_rule_ref: "corr-v1", appeal_rule_ref: "appeal-v1", created_at: "2026-11-01T00:00:00.000Z",
};

const wrap = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <AssignmentsDashboard />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

async function authorAndFillPolicy() {
  wrap();
  fireEvent.click(screen.getByRole("button", { name: "New assignment" }));
  type(/^Title/, "Forces");
  type(/^Description/, "Homework");
  fireEvent.click(screen.getByRole("button", { name: "Use 7A Mathematics" }));
  type(/^Maximum score/, "20");
  type(/^Score unit/, "points");
  type(/^Due \(school local time\)/, "2026-11-20T14:00");
  fireEvent.mouseDown(screen.getByRole("combobox", { name: /Submission format/ }));
  fireEvent.click(await screen.findByRole("option", { name: "Text entry" }));
  type(/^Accommodation rule/, "acc-v1");
  type(/^Extension rule/, "ext-v1");
  type(/^Lateness rule/, "none");
  type(/^Correction rule/, "corr-v1");
  type(/^Appeal rule/, "appeal-v1");
  post.mockResolvedValueOnce({ data: row({}) });
  fireEvent.click(screen.getByRole("button", { name: "Create draft" }));
  await screen.findByRole("button", { name: "Publish" });
}

describe("BPB-LMS-ASSIGNMENT-MODEL D4 joined journey", () => {
  beforeEach(() => {
    post.mockReset();
    patch.mockReset();
  });

  it("BP-BLUEPRINT-0635-AC-001: Change the due window or rubric after publication", async () => {
    // Given an assignment is published with due window D1 bound to policy version 1.
    await authorAndFillPolicy();
    expect(post).toHaveBeenCalledWith(
      "/lms/assignments",
      expect.objectContaining({ class_id: "cl-7a", subject_id: "sub-maths" }),
      { headers: { "Idempotency-Key": expect.any(String) } },
    );
    post.mockResolvedValueOnce({
      data: { assignment: row({ lifecycle_state: "published", policy_version: 1, assignment_version: 2 }), policy: policyV1 },
    });
    fireEvent.click(screen.getByRole("button", { name: "Publish" }));
    await screen.findByText(/Published\. The terms below are read-only/);
    const [publishUrl, publishBody, publishConfig] = post.mock.calls[1];
    expect(publishUrl).toBe(`/lms/assignments/${ID}/publish`);
    expect(publishBody).toMatchObject({ due_local: "2026-11-20T14:00", base_version: 1, submission_format: "text_entry" });
    expect(publishConfig).toEqual({ headers: { "Idempotency-Key": publishBody.intent_id } });

    // When an authorized teacher tries to edit the due window or the terms in place:
    // every policy input and the title are read-only, and no Publish or Save action exists.
    expect(screen.getByLabelText(/^Due \(school local time\)/)).toBeDisabled();
    expect(screen.getByLabelText(/^Maximum score/)).toBeDisabled();
    expect(screen.getByLabelText(/^Title/)).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Publish" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Save draft changes/ })).toBeNull();
    // Then the original policy remains retrievable and unchanged on screen.
    expect(screen.getByText("1 (publish)")).toBeInTheDocument();
    expect(screen.getByText("2026-11-20 14:00 Africa/Nairobi")).toBeInTheDocument();
    expect(patch).not.toHaveBeenCalled();

    // And a change needs a reasoned superseding record: without a reason it cannot be sent.
    const record = screen.getByRole("button", { name: /Record extension\/correction/ });
    type(/^New due \(school local time\)/, "2026-11-22T14:00");
    expect(record).toBeDisabled();
    expect(screen.getByText("Reason is required")).toBeInTheDocument();
    type(/^Reason/, "Power outage on the due day");
    expect(screen.getByText(/Recorded with your name, authority, base version and time\./)).toBeInTheDocument();
    post.mockResolvedValueOnce({
      data: {
        assignment: row({ lifecycle_state: "published", policy_version: 2, assignment_version: 3 }),
        policy: { ...policyV1, id: "pol-2", version: 2, kind: "extension", supersedes_version: 1,
          reason: "Power outage on the due day", due_local: "2026-11-22T14:00", due_instant: "2026-11-22T11:00:00.000Z" },
      },
    });
    await waitFor(() => expect(record).toBeEnabled());
    fireEvent.click(record);
    await screen.findByText("2 (extension)");
    const [extendUrl, extendBody, extendConfig] = post.mock.calls[2];
    expect(extendUrl).toBe(`/lms/assignments/${ID}/extensions`);
    expect(extendBody).toEqual({
      intent_id: extendBody.intent_id,
      base_version: 2,
      kind: "extension",
      reason: "Power outage on the due day",
      due_local: "2026-11-22T14:00",
    });
    expect(extendConfig).toEqual({ headers: { "Idempotency-Key": extendBody.intent_id } });
    const summary = screen.getByText("Supersedes version").parentElement as HTMLElement;
    expect(within(summary).getByText("1")).toBeInTheDocument();
    expect(screen.getByText("Power outage on the due day")).toBeInTheDocument();
    // The original v1 was never sent back for an edit: no PATCH, and v1 is a separate record.
    expect(patch).not.toHaveBeenCalled();

    // And no mutable late-penalty or percentage field is read or written.
    expect(screen.queryByLabelText(/penalt|percent/i)).toBeNull();
    for (const [, body] of post.mock.calls) {
      expect(Object.keys(body as object).join()).not.toMatch(/penalt|percent|allow_late|is_published/);
    }
  });

  it("BP-BLUEPRINT-0635-AC-001 (continued): an invalid policy is refused with the list of failing inputs and the draft stays a draft", async () => {
    await authorAndFillPolicy();
    post.mockRejectedValueOnce({
      response: {
        status: 422,
        data: { error: { code: "ASSIGNMENT_POLICY_INVALID", details: { failing_inputs: [
          { input: "component_weight", reason: "not_approved_by_plan" },
          { input: "appeal_rule_ref", reason: "required" },
        ] } } },
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Publish" }));
    const list = await screen.findByRole("list", { name: "Failing policy inputs" });
    expect(within(list).getByText("Component weight: not approved by plan")).toBeInTheDocument();
    expect(within(list).getByText("Appeal rule: required")).toBeInTheDocument();
    expect(screen.getByText("Draft assignment")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Publish" })).toBeInTheDocument();
  });
});
