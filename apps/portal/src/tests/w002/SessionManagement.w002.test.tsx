import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const currentSession = {
  id: "W002-CURRENT-SESSION",
  user_id: "W002-USER",
  created_at: "2026-08-01T00:00:00.000Z",
  updated_at: "2026-08-01T00:00:00.000Z",
  last_active_at: "2026-08-01T00:00:00.000Z",
  ip_address: "203.0.113.42",
  user_agent: "W002 tagged browser",
  device_type: "desktop" as const,
  browser: "W002 Browser",
  os: "W002 OS",
  is_current: true,
};

const mocks = vi.hoisted(() => ({
  details: vi.fn(),
  tenantSettings: vi.fn(),
  securitySettings: vi.fn(),
  activeRefetch: vi.fn(),
  revoke: vi.fn(),
  revokeOthers: vi.fn(),
}));

vi.mock("@/hooks/useSessionManagement", () => ({
  useActiveSessions: () => ({
    data: [currentSession], isLoading: false, error: null, refetch: mocks.activeRefetch,
  }),
  useSessionManagement: () => ({
    sessions: [currentSession], isLoading: false, error: null,
    revokeSession: { mutate: mocks.revoke },
    revokeAllOtherSessions: { mutate: mocks.revokeOthers },
  }),
  useUpdateSessionSettings: () => ({ mutate: vi.fn(), isPending: false }),
  useRevokeSession: () => ({ mutate: mocks.revoke, isPending: false }),
  useLogoutAllDevices: () => ({ mutate: mocks.revokeOthers, isPending: false }),
}));

vi.mock("@/lib/api/sessions", () => ({
  fetchUserSessionsWithDetails: mocks.details,
  fetchTenantSessionSettings: mocks.tenantSettings,
  fetchSecuritySettings: mocks.securitySettings,
}));

vi.mock("@/components/shared/ErrorState", () => ({
  ErrorState: ({ title, retry }: { title: string; retry?: () => void }) => (
    <section aria-label="query error">
      <h2>{title}</h2>
      {retry && <button onClick={retry}>Retry W002</button>}
    </section>
  ),
}));

vi.mock("@/components/ui/tabs", () => ({
  Tabs: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  TabsList: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  TabsTrigger: ({ children }: { children: React.ReactNode }) => <button role="tab">{children}</button>,
  TabsContent: ({ children }: { children: React.ReactNode }) => <section>{children}</section>,
}));

import { SessionManagement } from "@/components/settings/SessionManagement";
import SessionManagementPage from "@/pages/settings/SessionManagement";

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...view, client };
}

describe("W002 session inventory completeness", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.activeRefetch.mockResolvedValue(undefined);
    mocks.tenantSettings.mockResolvedValue({
      idle_timeout_minutes: 73,
      absolute_timeout_hours: 41,
      remember_me_days: 19,
      max_concurrent_sessions: 4,
    });
    mocks.securitySettings.mockResolvedValue({ enforcement: { session_policy: true } });
  });

  it("marks the current-only fallback partial and retains revoke-all when details reject", async () => {
    mocks.details.mockRejectedValue(new Error("W002-DETAILS-OUTAGE"));
    renderWithQuery(<SessionManagement />);

    expect(await screen.findByText("Session inventory is incomplete")).toBeInTheDocument();
    expect(screen.getByText("W002 Browser on W002 OS")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Revoke All Other Sessions" })).toBeInTheDocument();
    expect(screen.queryByText("No active sessions found")).not.toBeInTheDocument();
  });

  it("preserves a complete one-device inventory without an outage warning", async () => {
    mocks.details.mockResolvedValue([currentSession]);
    const { client } = renderWithQuery(<SessionManagement />);

    await waitFor(() => expect(
      client.getQueryState(["session-inventory-completeness", "W002-USER"])?.status,
    ).toBe("success"));
    expect(screen.getByText("W002 Browser on W002 OS")).toBeInTheDocument();
    expect(screen.queryByText("Session inventory is incomplete")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Revoke All Other Sessions" })).not.toBeInTheDocument();
  });

  it("renders a rejected policy read as retryable error, not fabricated defaults", async () => {
    mocks.details.mockResolvedValue([currentSession]);
    mocks.tenantSettings.mockRejectedValue(new Error("W002-POLICY-OUTAGE"));
    renderWithQuery(<SessionManagementPage />);

    expect(await screen.findByText("Session policy unavailable")).toBeInTheDocument();
    expect(screen.queryByText("30 minutes")).not.toBeInTheDocument();
    expect(screen.queryByText(/stored but not enforced/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry W002" })).toBeInTheDocument();
  });

  it("preserves tagged policy values and confirmed enforcement after successful reads", async () => {
    mocks.details.mockResolvedValue([currentSession]);
    renderWithQuery(<SessionManagementPage />);

    expect(await screen.findByText("73 minutes")).toBeInTheDocument();
    expect(screen.getByText("41 hours")).toBeInTheDocument();
    expect(screen.getByText("19 days")).toBeInTheDocument();
    expect(screen.queryByText("Session policy unavailable")).not.toBeInTheDocument();
    expect(screen.queryByText(/stored but not enforced/i)).not.toBeInTheDocument();
  });
});
