/**
 * US-65.2 (feature 65): publish with an immutable assessment policy. Publish is disabled
 * with an inline list of missing inputs; a 422 renders the failing-inputs list; a
 * published assignment is read-only and offers only "Request extension/correction".
 */
import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const post = vi.fn();
vi.mock("@/lib/api/backendApi", () => ({ backendApi: { post: (...a: unknown[]) => post(...a), get: vi.fn(), patch: vi.fn() } }));
vi.mock("@/hooks/useOnlineStatus", () => ({ useOnlineStatus: () => true }));

import { PublishPanel } from "@/components/lms/assignment-model/PublishPanel";
import type { LmsModelAssignment } from "@/lib/api/lmsAssignmentModel";

const draft: LmsModelAssignment = {
  id: "11111111-1111-4111-8111-111111111111", course_offering_id: null, subject_id: "s", class_id: "c", organization_id: "o",
  title: "Essay", description: "d", instructions: null, anchor_kind: "class_subject", assignment_version: 1,
  lifecycle_state: "draft", policy_version: null, submission_format: "text_entry", created_at: "", updated_at: "",
};
const fullPolicy = {
  max_score: "20", score_unit: "points", score_precision: 0, due_local: "2026-11-20T14:00", submission_format: "text_entry" as const,
  attempts_allowed: 1, accommodation_rule_ref: "a", extension_rule_ref: "e", lateness_rule_ref: "none", correction_rule_ref: "c", appeal_rule_ref: "p",
};
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);

describe("US-65.2 publish with an immutable assessment policy", () => {
  it("disables Publish and lists the missing inputs", () => {
    wrap(<PublishPanel assignment={draft} policy={{ max_score: "0" }} publishedPolicy={null} onPublished={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Publish" })).toBeDisabled();
    expect(screen.getByText("Maximum score greater than zero")).toBeInTheDocument();
    expect(screen.getByText("Appeal rule")).toBeInTheDocument();
  });

  it("renders the 422 failing-inputs list from the server", async () => {
    post.mockRejectedValueOnce({ response: { status: 422, data: { error: { code: "ASSIGNMENT_POLICY_INVALID", details: { failing_inputs: [{ input: "component_weight", reason: "not_approved" }] } } } } });
    wrap(<PublishPanel assignment={draft} policy={fullPolicy} publishedPolicy={null} onPublished={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Publish" }));
    await waitFor(() => expect(screen.getByText("Component weight: not approved")).toBeInTheDocument());
  });

  it("shows the conflict message on ASSIGNMENT_VERSION_CONFLICT", async () => {
    post.mockRejectedValueOnce({ response: { status: 409, data: { error: { code: "ASSIGNMENT_VERSION_CONFLICT" } } } });
    wrap(<PublishPanel assignment={draft} policy={fullPolicy} publishedPolicy={null} onPublished={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Publish" }));
    await waitFor(() => expect(screen.getByText(/Someone else changed this assignment/)).toBeInTheDocument());
  });

  it("makes a published assignment read-only with only the extension/correction request", () => {
    wrap(<PublishPanel assignment={{ ...draft, lifecycle_state: "published", policy_version: 1 }} policy={fullPolicy} publishedPolicy={null} onPublished={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Publish" })).toBeNull();
    expect(screen.getByText("Request extension/correction")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Record extension\/correction/ })).toBeDisabled();
    expect(screen.queryByLabelText(/penalty/i)).toBeNull();
  });
});
