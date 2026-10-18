import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  isPlatformAdmin: false,
  health: {
    metrics: undefined as Record<string, unknown>[] | undefined,
    isLoading: false,
    error: null as Error | null,
  },
  useSystemHealth: vi.fn(),
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ hasRole: (role: string) => role === "platform_admin" && mocks.isPlatformAdmin }),
}));

vi.mock("@/hooks/useSystemHealth", () => ({
  useSystemHealth: (tenantId?: string) => {
    mocks.useSystemHealth(tenantId);
    return mocks.health;
  },
}));

vi.mock("@/components/shared/ErrorState", () => ({
  ErrorState: ({ title, message }: { title: string; message: string }) => (
    <section aria-label="health error"><h2>{title}</h2><p>{message}</p></section>
  ),
}));

import { SystemHealthDashboard } from "@/components/monitoring/SystemHealthDashboard";

function renderDashboard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <SystemHealthDashboard tenantId="W002-TENANT" />
    </QueryClientProvider>,
  );
}

describe("W002 system health authorization and telemetry", () => {
  beforeEach(() => {
    mocks.isPlatformAdmin = false;
    mocks.health.metrics = undefined;
    mocks.health.isLoading = false;
    mocks.health.error = null;
    mocks.useSystemHealth.mockReset();
  });

  it("does not issue the platform query or fabricate telemetry for a school admin", () => {
    renderDashboard();

    expect(screen.getByText("Platform access required")).toBeInTheDocument();
    expect(mocks.useSystemHealth).not.toHaveBeenCalled();
    expect(screen.queryByText(/CPU Usage|Memory Usage|API Response/)).not.toBeInTheDocument();
  });

  it("renders only tagged metrics supported by the platform snapshot", () => {
    mocks.isPlatformAdmin = true;
    mocks.health.metrics = [
      { id: "W002-DB", metric_type: "database", value: 1, unit: "connected", recorded_at: "2030-01-01T00:00:00.000Z" },
      { id: "W002-TABLES", metric_type: "table_count", value: 73, unit: "tables", recorded_at: "2030-01-01T00:00:00.000Z" },
    ];
    expect(mocks.health.metrics.length).toBeGreaterThan(0);

    renderDashboard();

    expect(screen.getByText("Connected")).toBeInTheDocument();
    expect(screen.getByText("73")).toBeInTheDocument();
    expect(screen.queryByText("1 ms")).not.toBeInTheDocument();
    expect(screen.queryByText(/CPU Usage|Memory Usage|API Response/)).not.toBeInTheDocument();
  });

  it("keeps outage and successful-empty states distinct", () => {
    mocks.isPlatformAdmin = true;
    mocks.health.error = new Error("W002-HEALTH-OUTAGE");
    const { rerender } = renderDashboard();
    expect(screen.getByText("System health unavailable")).toBeInTheDocument();
    expect(screen.queryByText("No platform health snapshot is available.")).not.toBeInTheDocument();

    mocks.health.error = null;
    mocks.health.metrics = [];
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    rerender(<QueryClientProvider client={client}><SystemHealthDashboard /></QueryClientProvider>);
    expect(screen.getByText("No platform health snapshot is available.")).toBeInTheDocument();
    expect(screen.queryByText("System health unavailable")).not.toBeInTheDocument();
  });
});
