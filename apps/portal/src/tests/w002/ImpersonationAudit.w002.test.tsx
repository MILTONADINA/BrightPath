import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  role: "admin",
  logs: vi.fn(),
  stats: vi.fn(),
}));

const taggedLogs = [{
  id: "W002-AUDIT-SESSION",
  impersonator_id: "W002-ADMIN-ID",
  impersonator_name: "W002 Ada Administrator",
  target_user_id: "W002-TARGET-ID",
  target_user_name: "W002 Tayo Target",
  tenant_id: "W002-TENANT",
  reason: "W002 tagged support reason",
  started_at: "2026-08-01T10:00:00.000Z",
  ended_at: "2026-08-01T10:11:00.000Z",
  actions_performed: 4,
}];

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => {
    const role = mocks.role === "school_admin" ? "admin" : mocks.role === "school_owner" ? "owner" : mocks.role;
    return {
      profile: { id: "W002-ADMIN-ID", tenant_id: "W002-TENANT" },
      roles: [{ role }],
      hasRole: (allowed: string) => allowed === role,
      hasAnyRole: (allowed: string[]) => allowed.includes(role),
    };
  },
}));

vi.mock("@/lib/api/sessions", () => ({
  fetchImpersonationLogs: mocks.logs,
  fetchImpersonationStats: mocks.stats,
  endImpersonationSession: vi.fn(),
  logImpersonationAction: vi.fn(),
}));

vi.mock("@/components/shared/ErrorState", () => ({
  ErrorState: ({ title, retry }: { title: string; retry?: () => void }) => (
    <section aria-label="query error"><h2>{title}</h2>{retry && <button onClick={retry}>Retry W002</button>}</section>
  ),
}));

import ImpersonationAuditPage from "@/pages/admin/ImpersonationAudit";

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter><ImpersonationAuditPage /></MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("W002 impersonation audit authorization and query states", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.role = "admin";
    mocks.logs.mockResolvedValue(taggedLogs);
    mocks.stats.mockResolvedValue({
      total_sessions: 47,
      active_sessions: 6,
      unique_impersonators: 9,
      unique_targets: 21,
      avg_session_duration_minutes: 13,
    });
  });

  it("invokes both reads and renders their tagged evidence for an authorized administrator", async () => {
    expect(taggedLogs).toHaveLength(1);
    renderPage();

    await waitFor(() => expect(mocks.logs).toHaveBeenCalledTimes(1));
    expect(mocks.stats).toHaveBeenCalledWith(30);
    expect(await screen.findByText("W002 Ada Administrator")).toBeInTheDocument();
    expect(screen.getByText("W002 Tayo Target")).toBeInTheDocument();
    expect(screen.getByText("47")).toBeInTheDocument();
    expect(screen.getByText("6")).toBeInTheDocument();
  });

  it.each(["owner", "school_admin", "school_owner"])(
    "uses the canonical /auth/roles result for backend-authorized %s",
    async (role) => {
      mocks.role = role;
      renderPage();
      expect(await screen.findByText("W002 tagged support reason")).toBeInTheDocument();
      expect(mocks.logs).toHaveBeenCalledTimes(1);
    },
  );

  it("renders a read failure instead of zero telemetry or an empty audit table", async () => {
    mocks.logs.mockRejectedValue(new Error("W002-AUDIT-OUTAGE"));
    renderPage();

    expect(await screen.findByText("Impersonation audit unavailable")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry W002" })).toBeInTheDocument();
    expect(screen.queryByText("No impersonation sessions found")).not.toBeInTheDocument();
    expect(screen.queryByText("0 min")).not.toBeInTheDocument();
  });

  it("does not issue security reads for an unrelated role", () => {
    mocks.role = "teacher";
    renderPage();
    expect(screen.getByText("Administrator access required")).toBeInTheDocument();
    expect(mocks.logs).not.toHaveBeenCalled();
    expect(mocks.stats).not.toHaveBeenCalled();
  });
});
