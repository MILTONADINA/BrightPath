import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { capabilityRouteOwnsPath } from "@/hooks/useCapabilities/capability-route-policy";

/**
 * Preflight G5.5: a stale or forged deep link to a resource outside the
 * principal's school is refused. The route pattern admits exactly one record
 * page (no child/sibling widening), and when the backend refuses the forged
 * id (404 for a cross-school record) the page shows the refusal and none of
 * the record's data.
 */
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    profile: { id: "u1", tenant_id: "t1", full_name: "Test User" },
    roles: [{ role: "admin" }],
    hasRole: () => true,
    isLoading: false,
    user: { id: "u1" },
    tenantId: "t1",
    getCurrentTenantId: () => "t1",
  }),
}));
vi.mock("@/lib/production-logger", () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));
vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({ id: "other-school-assessment" }) };
});
vi.mock("@/lib/api/grades", () => ({
  fetchAssessmentWithRelations: vi.fn(),
  fetchAssessmentGradeScores: vi.fn(),
}));
vi.mock("@/components/DashboardLayout", () => ({
  DashboardLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/lib/api/backendApi", () => ({
  backendApi: { get: vi.fn().mockRejectedValue(new Error("refused")), post: vi.fn() },
}));

import AssessmentDetail from "@/pages/grades/AssessmentDetail";
import { fetchAssessmentWithRelations, fetchAssessmentGradeScores } from "@/lib/api/grades";

describe("G5.5 forged deep link to a resource outside the principal's school", () => {
  beforeEach(() => vi.clearAllMocks());

  it("G5.5: a record route owns exactly one record page, not a child or sibling path", () => {
    expect(capabilityRouteOwnsPath("/grades/assessment/:id", "/grades/assessment/abc")).toBe(true);
    expect(capabilityRouteOwnsPath("/grades/assessment/:id", "/grades/assessment/abc/extra")).toBe(false);
    expect(capabilityRouteOwnsPath("/grades/assessment/:id", "/grades/assessment/")).toBe(false);
    expect(capabilityRouteOwnsPath("/grades/assessment/:id", "/grades/other/abc")).toBe(false);
  });

  it("G5.5: the backend refusal of a cross-school id renders no record data", async () => {
    vi.mocked(fetchAssessmentWithRelations).mockRejectedValue(new Error("Not Found"));
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <AssessmentDetail />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(await screen.findByText("Couldn't load assessment")).toBeTruthy();
    expect(screen.queryByText("Server-calculated across 30 grades")).toBeNull();
    expect(fetchAssessmentWithRelations).toHaveBeenCalledWith("other-school-assessment");
    expect(fetchAssessmentGradeScores).not.toHaveBeenCalled();
  });
});
