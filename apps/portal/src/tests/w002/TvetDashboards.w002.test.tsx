import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  errorKey: "",
  canListAttachments: true,
  attachments: vi.fn(),
  refetch: vi.fn(),
  principalStats: vi.fn(),
  attachmentStats: vi.fn(),
  hodStats: vi.fn(),
  hodPassRates: vi.fn(),
  hodUnitsRead: vi.fn(),
  hodWorkloadRead: vi.fn(),
  emptyHodUnits: false,
}));

const result = <T,>(key: string, data: T) => ({
  data,
  isLoading: false,
  error: mocks.errorKey === key ? new Error(`W002-${key}-OUTAGE`) : null,
  refetch: mocks.refetch,
});

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    tenantId: "W002-TENANT", getCurrentTenantId: () => 'W002-TENANT',
    profile: { tenant_id: "W002-TENANT" },
    hasAnyRole: () => mocks.canListAttachments,
  }),
}));

vi.mock("@/hooks/useTvet", () => ({
  useTVETPrincipalStats: (tenantId?: string) => {
    mocks.principalStats(tenantId);
    return tenantId ? result("principal-stats", {
      students: 321, instructors: 22, trades: 7, partners: 8, activeAttachments: 9, competencyUnits: 10,
    }) : result("disabled-principal-stats", undefined);
  },
  useTVETTrades: () => result("trades", []),
  useTVETPartners: () => result("partners", []),
  useAttachmentStats: (tenantId?: string) => {
    mocks.attachmentStats(tenantId);
    return tenantId ? result("attachment-stats", { pending: 3, active: 4, completed: 0 })
      : result("disabled-attachment-stats", undefined);
  },
  useTVETHODStats: (tenantId?: string) => {
    mocks.hodStats(tenantId);
    return tenantId ? result("hod-stats", { units: 17, instructors: 5, trainees: 88, completedAssessments: 44 })
      : result("disabled-hod-stats", undefined);
  },
  useTVETCompetencyUnits: (tenantId?: string) => {
    mocks.hodUnitsRead(tenantId);
    return result("units", mocks.emptyHodUnits ? [] : [{
      id: "W002-UNIT-ID", unit_title: "W002 Unit Title", unit_code: "W002-CODE",
      total_hours: 73, description: "W002 unit description", instructor_count: 2,
    }]);
  },
  useTVETInstructorWorkload: (tenantId?: string) => {
    mocks.hodWorkloadRead(tenantId);
    return result("workload", { "W002-INSTRUCTOR-ID": { units: 6, hours: 12 } });
  },
  useTVETCompetencyPassRates: (tenantId?: string) => {
    mocks.hodPassRates(tenantId);
    return tenantId ? result("pass-rates", { "W002-UNIT-ID": { passed: 9, total: 10 } })
      : result("disabled-pass-rates", undefined);
  },
}));

vi.mock("@/lib/api/tvet", () => ({
  fetchStudentAttachments: mocks.attachments,
}));

vi.mock("@/hooks/useToast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/components/tvet/TradeList", () => ({ TradeList: () => <div>W002 Trade Management</div> }));
vi.mock("@/components/tvet/PartnerList", () => ({ PartnerList: () => <div>W002 Partner Management</div> }));
vi.mock("@/components/shared/ErrorState", () => ({
  ErrorState: ({ title, retry }: { title: string; retry?: () => void }) => (
    <section aria-label="query error"><h2>{title}</h2>{retry && <button onClick={retry}>Retry W002</button>}</section>
  ),
}));
vi.mock("@/components/ui/tabs", () => ({
  Tabs: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  TabsList: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  TabsTrigger: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  TabsContent: ({ children }: { children: React.ReactNode }) => <section>{children}</section>,
}));

import HODTVETDashboard from "@/pages/tvetadmin/hod/Dashboard";
import TVETPrincipalDashboard from "@/pages/tvetadmin/principal/Dashboard";

function renderPage(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>,
  );
}

describe("W002 TVET dashboard contracts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.errorKey = "";
    mocks.canListAttachments = true;
    mocks.refetch.mockResolvedValue(undefined);
    mocks.principalStats.mockReset();
    mocks.attachmentStats.mockReset();
    mocks.hodStats.mockReset();
    mocks.hodPassRates.mockReset();
    mocks.hodUnitsRead.mockReset();
    mocks.hodWorkloadRead.mockReset();
    mocks.emptyHodUnits = false;
    mocks.attachments.mockResolvedValue([
      { id: "W002-COMPLETED-ONE", status: "completed" },
      { id: "W002-COMPLETED-TWO", status: "completed" },
    ]);
  });

  it("renders a principal read failure instead of zero or genuine-empty institutional data", () => {
    mocks.errorKey = "partners";
    renderPage(<TVETPrincipalDashboard />);
    expect(screen.getByText("TVET dashboard unavailable")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry W002" })).toBeInTheDocument();
    expect(screen.queryByText("No industry partners registered")).not.toBeInTheDocument();
    expect(screen.queryByText("321")).not.toBeInTheDocument();
  });

  it("reads and displays a nonzero completed count for an authorized principal", async () => {
    renderPage(<TVETPrincipalDashboard />);
    await waitFor(() => expect(mocks.attachments).toHaveBeenCalledWith(undefined, "completed"));
    const completed = await screen.findByText("2");
    expect(completed).toBeInTheDocument();
    expect(screen.getByText("321")).toBeInTheDocument();
    expect(screen.queryByText("Completion count unavailable for this role")).not.toBeInTheDocument();
  });

  it("preserves the standalone dashboard without issuing an unauthorized attachment-list read", () => {
    mocks.canListAttachments = false;
    renderPage(<TVETPrincipalDashboard />);
    expect(screen.getByText("Completion count unavailable for this role")).toBeInTheDocument();
    expect(mocks.principalStats).toHaveBeenCalledWith(undefined);
    expect(mocks.attachmentStats).toHaveBeenCalledWith(undefined);
    expect(screen.getAllByText("Unavailable").length).toBeGreaterThan(0);
    expect(mocks.attachments).not.toHaveBeenCalled();
    expect(screen.queryByText("Institution Settings")).not.toBeInTheDocument();
    expect(screen.queryByText("Manage Industrial Attachments")).not.toBeInTheDocument();
    expect(screen.getByText("Add Trade")).toBeInTheDocument();
    expect(screen.getByText("W002 Trade Management")).toBeInTheDocument();
    expect(screen.getByText("W002 Partner Management")).toBeInTheDocument();
  });

  it("renders an HOD read failure instead of zero and empty dashboard claims", () => {
    mocks.canListAttachments = true;
    mocks.errorKey = "hod-stats";
    renderPage(<HODTVETDashboard />);
    expect(screen.getByText("TVET department dashboard unavailable")).toBeInTheDocument();
    expect(screen.queryByText("No competency units found")).not.toBeInTheDocument();
    expect(screen.queryByText("17")).not.toBeInTheDocument();
  });

  it("preserves genuine-empty HOD units after every read succeeds", () => {
    mocks.canListAttachments = true;
    mocks.emptyHodUnits = true;
    renderPage(<HODTVETDashboard />);
    expect(screen.getByText("No competency units found")).toBeInTheDocument();
    expect(screen.getByText("17")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "query error" })).not.toBeInTheDocument();
  });

  it("keeps standalone HOD TVET units and workload usable without forbidden aggregate reads", () => {
    mocks.canListAttachments = false;
    renderPage(<HODTVETDashboard />);
    expect(mocks.hodStats).toHaveBeenCalledWith(undefined);
    expect(mocks.hodPassRates).toHaveBeenCalledWith(undefined);
    expect(mocks.hodUnitsRead).toHaveBeenCalledWith("W002-TENANT");
    expect(mocks.hodWorkloadRead).toHaveBeenCalledWith("W002-TENANT");
    expect(screen.getByText("W002 Unit Title")).toBeInTheDocument();
    expect(screen.getByText("6 units • 12 hours")).toBeInTheDocument();
    expect(screen.getAllByText("Unavailable")).toHaveLength(2);
    expect(screen.getByText("Performance aggregates unavailable for this role")).toBeInTheDocument();
  });
});
