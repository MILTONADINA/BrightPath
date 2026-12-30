/**
 * US-65.5 (feature 65): lateness facts stay apart from immutable results. The panel shows
 * each fact with its receipt, deadline and extension versions, never a penalised score
 * field; a consequence is a separate record posted with an Idempotency-Key.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const get = vi.fn();
const post = vi.fn();
vi.mock("@/lib/api/backendApi", () => ({ backendApi: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a), patch: vi.fn() } }));

import { LatenessFactsPanel } from "@/components/lms/assignment-model/LatenessFactsPanel";
import { formatLateBy } from "@/components/lms/assignment-model/LatenessFactsPanel.helpers";
import { decideLmsLatenessConsequence } from "@/lib/api/lmsAssignmentModel";

const fact = {
  id: "f1", receipt_id: "r1", policy_version: 1, deadline_instant: "2026-11-20T11:00:00.000Z",
  extension_version: 1, is_late: true, late_by_seconds: 2400, derived_at: "2026-11-20T11:40:00.000Z",
};
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);

describe("US-65.5 lateness facts apart from immutable results", () => {
  beforeEach(() => { get.mockReset(); post.mockReset(); });

  it("shows the fact bound to its receipt, deadline and extension versions, with no score field", async () => {
    get.mockResolvedValue({ data: [fact], meta: { limit: 25, hasMore: false, nextCursor: null } });
    wrap(<LatenessFactsPanel assignmentId="a1" />);
    await waitFor(() => expect(screen.getByText("Late by 40 min")).toBeInTheDocument());
    expect(screen.getByText(/Receipt r1; deadline 2026-11-20T11:00:00.000Z \(policy version 1\); extension version 1/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/score/i)).toBeNull();
  });

  it("renders the denied state with no existence leak", async () => {
    get.mockRejectedValue({ response: { status: 403, data: { error: { code: "LMS_CAPABILITY_DENIED" } } } });
    wrap(<LatenessFactsPanel assignmentId="a1" />);
    await waitFor(() => expect(screen.getByText("This area is not available")).toBeInTheDocument());
  });

  it("records a consequence as a separate resource with an idempotency key", async () => {
    post.mockResolvedValue({ data: { id: "c1" } });
    await decideLmsLatenessConsequence("a1", "f1", { intent_id: "i1", decision: "deduction", deduction_points: "2.5", reason: "Late" });
    expect(post).toHaveBeenCalledWith(
      "/lms/assignments/a1/lateness/f1/consequence",
      { intent_id: "i1", decision: "deduction", deduction_points: "2.5", reason: "Late" },
      { headers: { "Idempotency-Key": "i1" } },
    );
  });

  it("formats late-by durations", () => {
    expect(formatLateBy(2400)).toBe("40 min");
    expect(formatLateBy(90_000)).toBe("1 d 1 h 0 min");
  });
});
