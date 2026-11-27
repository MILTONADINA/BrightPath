import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  platformAdmin: false,
  pending: vi.fn(),
  decide: vi.fn(),
  mutate: vi.fn(),
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ hasRole: (role: string) => role === "platform_admin" && mocks.platformAdmin }),
}));
vi.mock("@/hooks/usePrincipalTransfer", () => ({
  usePendingTransferRequests: () => mocks.pending(),
  useDecideTransferRequest: () => mocks.decide(),
}));
vi.mock("@/components/shared/ErrorState", () => ({
  ErrorState: ({ title, message }: { title: string; message: string }) => (
    <section><h1>{title}</h1><p>{message}</p></section>
  ),
}));
vi.mock("@/components/shared/PageHeader", () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
vi.mock("@/components/shared/EmptyState", () => ({
  EmptyState: ({ title }: { title: string }) => <p>{title}</p>,
}));

import PrincipalTransferRequests from "@/pages/vendor/PrincipalTransferRequests";

describe("W002 principal transfer reviewer contract", () => {
  beforeEach(() => {
    mocks.platformAdmin = false;
    mocks.pending.mockReset();
    mocks.decide.mockReset();
    mocks.pending.mockReturnValue({ data: [], isLoading: false, error: null });
    mocks.mutate.mockReset();
    mocks.decide.mockReturnValue({ mutate: mocks.mutate, isPending: false });
  });

  it("regression: a vendor neither invokes platform APIs nor receives decision controls", () => {
    render(<PrincipalTransferRequests />);
    expect(screen.getByText("Transfer review unavailable")).toBeInTheDocument();
    expect(mocks.pending).not.toHaveBeenCalled();
    expect(mocks.decide).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Approve" })).not.toBeInTheDocument();
  });

  it("preservation: a platform administrator sees a non-empty actionable queue", () => {
    mocks.platformAdmin = true;
    mocks.pending.mockReturnValue({
      data: [{
        id: "w002-transfer-1",
        tenant_id: "w002-tenant-owner-1",
        tenant_name: "W002 Transfer Academy",
        from_principal: { full_name: "W002 Requester", email: "old@example.test" },
        to_principal: { email: "new@example.test" },
        reason: "W002 tagged reason",
        created_at: "2026-08-16T12:00:00.000Z",
        status: "PENDING",
      }],
      isLoading: false,
      error: null,
    });

    render(<PrincipalTransferRequests />);
    expect(mocks.pending).toHaveBeenCalledTimes(1);
    expect(mocks.decide).toHaveBeenCalledTimes(1);
    expect(screen.getByText("W002 Transfer Academy")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Approve" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reject" })).toBeInTheDocument();
  });

  // The platform review route is predicated on { id, tenant_id }: the decision
  // must carry the tenant of the row the administrator addressed, not the
  // reviewer's own (a platform administrator has none).
  it("carries the addressed row tenant_id into the decision", async () => {
    mocks.platformAdmin = true;
    mocks.pending.mockReturnValue({
      data: [{
        id: "w002-transfer-1",
        tenant_id: "w002-tenant-owner-1",
        tenant_name: "W002 Transfer Academy",
        from_principal: { full_name: "W002 Requester", email: "old@example.test" },
        to_principal: { email: "new@example.test" },
        reason: "W002 tagged reason",
        created_at: "2026-08-16T12:00:00.000Z",
        status: "PENDING",
      }],
      isLoading: false,
      error: null,
    });

    render(<PrincipalTransferRequests />);
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));

    const confirm = await screen.findByRole("button", { name: "Approve Transfer" });
    fireEvent.click(confirm);

    await waitFor(() =>
      expect(mocks.mutate).toHaveBeenCalledWith({
        requestId: "w002-transfer-1",
        tenantId: "w002-tenant-owner-1",
        decision: "APPROVED",
      })
    );
  });
});
