/**
 * Regression test for the corrected useSubmitAssignment call chain.
 *
 * The hook used to call submitAssignmentRPC(data) with a SINGLE arg, but the
 * RPC declares (tenantId, assignmentId, submissionData) — so assignmentId
 * landed undefined and the POST hit /assignments/undefined/submit. The hook now
 * passes (profile.tenant_id, data.assignment_id, { text_content,
 * submission_notes }); this test pins that contract so it can't regress.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const submitAssignmentRPC = vi
  .fn()
  .mockResolvedValue({ id: "sub1", status: "submitted" });

vi.mock("@/lib/api/assignments", () => ({
  submitAssignmentRPC: (...args: unknown[]) => submitAssignmentRPC(...args),
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ profile: { id: "u1", tenant_id: "t1" } }),
}));

vi.mock("@/lib/authorization/checkPermissions", () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock("@/lib/audit/auditLogger", () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import { useSubmitAssignment } from "@/hooks/useAssignments/submissions";

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe("useSubmitAssignment call chain", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("passes (tenantId, assignmentId, {text_content, submission_notes})", async () => {
    const { result } = renderHook(() => useSubmitAssignment(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        assignment_id: "asg-1",
        student_id: "stu-1",
        text_content: "My answer",
        submission_notes: "see attached",
      });
    });

    // assignment_id must be forwarded as the 2nd arg, never undefined.
    expect(submitAssignmentRPC).toHaveBeenCalledWith("t1", "asg-1", {
      text_content: "My answer",
      submission_notes: "see attached",
    });
  });
});
