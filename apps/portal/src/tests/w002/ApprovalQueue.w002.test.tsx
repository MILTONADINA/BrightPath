import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  pendingApprovals: [] as Record<string, unknown>[],
  reviewApproval: vi.fn(),
}));

vi.mock("@/hooks/useCommunicationTemplates", () => ({
  useCommunicationTemplates: () => ({
    pendingApprovals: mocks.pendingApprovals,
    reviewApproval: mocks.reviewApproval,
    isReviewing: false,
  }),
}));

vi.mock("date-fns", () => ({
  formatDistanceToNow: (value: Date) =>
    value.toISOString().startsWith("2030") ? "W002-TAGGED-EXPIRY" : "W002-TAGGED-AGE",
}));

import { ApprovalQueue } from "@/components/communication/ApprovalQueue";

describe("W002 approval evidence", () => {
  beforeEach(() => {
    mocks.pendingApprovals = [];
    mocks.reviewApproval.mockReset();
  });

  it("shows the tagged decision evidence before offering approval", () => {
    mocks.pendingApprovals = [{
      id: "W002-APPROVAL-ID",
      tenant_id: "W002-TENANT",
      message_id: "OPAQUE-ID-MUST-NOT-BE-THE-PREVIEW",
      reviewer_role: "principal",
      status: "pending",
      created_at: "2029-01-02T03:04:05.000Z",
      updated_at: "2029-01-02T03:04:05.000Z",
      expires_at: "2030-02-03T04:05:06.000Z",
      reason: "W002-TAGGED-REASON",
      communication: {
        subject: "W002-TAGGED-SUBJECT",
        body: "W002-TAGGED-BODY <img src=x onerror=alert(1)>",
        recipients: [{ count: 17 }, { count: 29 }],
      },
      requested_by_profile: { full_name: "W002-TAGGED-REQUESTER" },
    }];
    expect(mocks.pendingApprovals).toHaveLength(1);

    const { container } = render(<ApprovalQueue />);

    expect(screen.getByText("W002-TAGGED-SUBJECT")).toBeInTheDocument();
    expect(screen.getByText("W002-TAGGED-BODY <img src=x onerror=alert(1)>")).toBeInTheDocument();
    expect(screen.getByText(/W002-TAGGED-REQUESTER/)).toBeInTheDocument();
    expect(screen.getByText(/W002-TAGGED-REASON/)).toBeInTheDocument();
    expect(screen.getByText(/Resolved at send time/)).toBeInTheDocument();
    expect(screen.queryByText(/46/)).not.toBeInTheDocument();
    expect(screen.getByText(/W002-TAGGED-EXPIRY/)).toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(mocks.reviewApproval).toHaveBeenCalledWith({
      id: "W002-APPROVAL-ID",
      status: "approved",
    });
  });

  it("preserves the legitimate empty queue", () => {
    render(<ApprovalQueue />);

    expect(screen.getByText("No pending approvals")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Approve" })).not.toBeInTheDocument();
  });
});
