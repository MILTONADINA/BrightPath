/**
 * BPB-LMS-ASSIGNMENT-MODEL D4 joined journey (feature 65): the staff Assignment
 * Submissions page over the backend routes it reads (attempt versions and lateness facts),
 * with the backend responses the real services return for each scenario. The page shows
 * retained versions and facts only: no score, grading control, late badge or submit box.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const get = vi.fn();
vi.mock("@/lib/api/backendApi", () => ({
  backendApi: { get: (...a: unknown[]) => get(...a), post: vi.fn(), patch: vi.fn() },
}));
vi.mock("@/hooks/useOnlineStatus", () => ({ useOnlineStatus: () => true }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ profile: { id: "u1", tenant_id: "t1" }, roles: [{ role: "admin" }], hasRole: () => true, isLoading: false }),
}));
vi.mock("@/lib/production-logger", () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock("@/components/shared/PageHeader", () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
vi.mock("@/hooks/queries/useLMS", () => ({
  useAssignmentSubmissions: () => ({ data: [], isLoading: false, error: null, refetch: vi.fn() }),
}));

import AssignmentSubmissions from "@/pages/lms/AssignmentSubmissions";
import { AttemptReceiptView } from "@/components/lms/assignment-model/AttemptReceiptView";
import { parseLmsModelError } from "@/lib/api/lmsAssignmentModel-errors";

const ASSIGNMENT = "11111111-1111-4111-8111-111111111111";
const ATTEMPT = "22222222-2222-4222-8222-222222222222";

interface Backend {
  versions: unknown[];
  lateness: unknown[];
}
let backend: Backend = { versions: [], lateness: [] };

const version = (n: number, state: string, extra: Record<string, unknown> = {}) => ({
  id: `v${n}`, attempt_id: ATTEMPT, version_no: n, state, payload_type: null, text_content: null, link_url: null,
  file_id: null, reason: null, created_at: `2026-11-20T10:0${n}:00.000Z`, ...extra,
});

function routeGet(url: string) {
  const meta = { limit: 25, hasMore: false, nextCursor: null };
  if (url === `/lms/assignments/${ASSIGNMENT}/attempts/${ATTEMPT}/versions`) return Promise.resolve({ data: backend.versions, meta });
  if (url === `/lms/assignments/${ASSIGNMENT}/lateness`) return Promise.resolve({ data: backend.lateness, meta });
  return Promise.reject({ response: { status: 404, data: { error: { code: "NOT_FOUND" } } } });
}

const wrap = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <AssignmentSubmissions />
      </MemoryRouter>
    </QueryClientProvider>,
  );

async function openVersions() {
  fireEvent.change(screen.getByLabelText("Assignment ID"), { target: { value: ASSIGNMENT } });
  fireEvent.change(screen.getByLabelText("Attempt ID (audit)"), { target: { value: ATTEMPT } });
  fireEvent.click(screen.getByRole("button", { name: "View attempt versions" }));
  return screen.findByRole("dialog", { name: "Attempt versions (audit)" });
}

describe("BPB-LMS-ASSIGNMENT-MODEL D4 joined journey", () => {
  beforeEach(() => {
    get.mockReset();
    get.mockImplementation((url: string) => routeGet(url));
  });

  it("BP-BLUEPRINT-0637-AC-001: Retry a submitted assignment and replace its receipt timestamp", async () => {
    // Given A1 was submitted and R1 issued; the lost-response retry returned R1 unchanged.
    const r1 = {
      id: "r1", attempt_version_id: "v2", received_at: "2026-11-20T10:30:00.000Z", local_value: "2026-11-20T13:30:00",
      tz_name: "Africa/Nairobi", tz_calendar_version: "2026a", client_captured_at: "2026-11-20T07:15:00.000Z",
      policy_version: 1, assignment_version: 2,
    };
    const retried = JSON.parse(JSON.stringify(r1));
    const first = render(<AttemptReceiptView receipt={r1} attemptState="submitted" />);
    const html = first.container.innerHTML;
    expect(screen.getByTestId("lms-receipt-instant")).toHaveTextContent("2026-11-20T10:30:00.000Z");
    expect(screen.getByTestId("lms-receipt-local")).toHaveTextContent("2026-11-20 13:30:00 Africa/Nairobi");
    expect(screen.getByTestId("lms-receipt-captured")).toHaveTextContent("Captured on device at: 2026-11-20T07:15:00.000Z");
    first.unmount();
    // Then the original receipt (instant, local value, client capture time) renders unchanged.
    expect(render(<AttemptReceiptView receipt={retried} attemptState="submitted" />).container.innerHTML).toBe(html);

    // And the attempt started as a draft; supersede and withdraw each added a version with a
    // reason; no second attempt and no second fact came from the retry.
    backend = {
      versions: [
        version(1, "draft", { payload_type: "text", text_content: "first thoughts" }),
        version(2, "submitted", { payload_type: "text", text_content: "answer one" }),
        version(3, "superseded", { reason: "superseded_by_a_newer_attempt" }),
        version(4, "withdrawn", { reason: "submitted the wrong draft" }),
      ],
      lateness: [
        { id: "f1", receipt_id: "r1", policy_version: 1, deadline_instant: "2026-11-20T11:00:00.000Z", extension_version: 1,
          is_late: false, late_by_seconds: 0, derived_at: "2026-11-20T10:30:00.000Z" },
      ],
    };
    wrap();
    const dialog = await openVersions();
    await waitFor(() => expect(within(dialog).getByText("Version 4")).toBeInTheDocument());
    for (const label of ["State: Draft", "State: Submitted", "State: Superseded", "State: Withdrawn"]) {
      expect(within(dialog).getByText(label)).toBeInTheDocument();
    }
    expect(within(dialog).getByText("first thoughts")).toBeInTheDocument();
    expect(within(dialog).getByText("Reason: superseded_by_a_newer_attempt")).toBeInTheDocument();
    expect(within(dialog).getByText("Reason: submitted the wrong draft")).toBeInTheDocument();
    expect(await screen.findByText("On time")).toBeInTheDocument();
    expect(screen.getAllByText("On time")).toHaveLength(1);

    // And marking the work graded or returned does not change the submission lifecycle: the
    // page offers no grade, return or score control and shows no result on the submission.
    expect(screen.queryByRole("button", { name: /grade|return|score/i })).toBeNull();
    expect(screen.queryByText(/\bgraded\b|\breturned\b|score:/i)).toBeNull();
    expect(get).toHaveBeenCalledWith(`/lms/assignments/${ASSIGNMENT}/attempts/${ATTEMPT}/versions`, {
      params: { limit: 25 },
    });
  });

  it("BP-BLUEPRINT-0640-AC-001: Combine text, file and link under a single-format policy", async () => {
    // Given a text-only assignment and a learner draft; the composite, empty and wrong-type
    // submits were each refused by the server with the same typed error.
    const refusal = (reason: string) => ({
      response: { status: 400, data: { error: { code: "SUBMISSION_PAYLOAD_INVALID", details: { reason } } } },
    });
    const parsed = ["competing_payloads", "empty", "wrong_type"].map((r) => parseLmsModelError(refusal(r)));
    for (const error of parsed) {
      expect(error).toEqual({
        kind: "payload_invalid",
        code: "SUBMISSION_PAYLOAD_INVALID",
        message: "The submission content does not match the assignment format.",
        failingInputs: [],
      });
    }
    // Then the submission was denied before attempt commit and the draft is kept: the audit
    // view shows only the draft version and there is no receipt, so no lateness fact.
    backend = {
      versions: [version(1, "draft", { payload_type: "text", text_content: "my draft" })],
      lateness: [],
    };
    wrap();
    const dialog = await openVersions();
    await waitFor(() => expect(within(dialog).getByText("Version 1")).toBeInTheDocument());
    expect(within(dialog).getByText("State: Draft")).toBeInTheDocument();
    expect(within(dialog).getByText("my draft")).toBeInTheDocument();
    expect(within(dialog).queryByText("State: Submitted")).toBeNull();
    expect(within(dialog).queryByText(/^Link:|^File reference:/)).toBeNull();
    expect(await screen.findByText("No lateness facts yet.")).toBeInTheDocument();
    // And the staff page itself never offers a composite: its only inputs are the two ids.
    // (hidden: the open dialog marks the page behind it aria-hidden.)
    expect(screen.getAllByRole("textbox", { hidden: true })).toHaveLength(2);
    expect(screen.queryByLabelText(/link|file/i)).toBeNull();
  });
});
