import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ navigate: vi.fn() }));

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return { ...actual, useNavigate: () => mocks.navigate };
});
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { email: "w002-vc@example.test" }, profile: { tenant_id: "W002-TENANT" } }),
}));
vi.mock("@/hooks/useUniversity", () => ({
  useVCStats: () => ({ data: { students: 71, staff: 72, faculties: 73, departments: 74, programs: 75, courses: 76 }, isLoading: false }),
  useVCFaculties: () => ({ data: [], isLoading: false }),
  useVCAnnouncements: () => ({ data: [] }),
}));
vi.mock("@/components/university/FacultyList", () => ({ FacultyList: () => <div>W002 Faculty List</div> }));
vi.mock("@/components/university/DepartmentList", () => ({ DepartmentList: () => <div>W002 Department List</div> }));
vi.mock("@/components/ui/tabs", () => ({
  Tabs: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  TabsList: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  TabsTrigger: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  TabsContent: ({ children }: { children: React.ReactNode }) => <section>{children}</section>,
}));

import VCDashboard from "@/pages/university/vc/Dashboard";

describe("W002 vice-chancellor action routes", () => {
  it("does not render controls whose destinations reject the vice_chancellor role", () => {
    render(<MemoryRouter><VCDashboard /></MemoryRouter>);
    for (const label of [
      "Academic Calendar", "Send Announcement", "Manage DVCs", "Financial Reports",
      "Open Finance Dashboard", "View Financial Reports",
    ]) expect(screen.queryByText(label)).not.toBeInTheDocument();
  });

  it("preserves the VC-owned management and reporting actions", () => {
    render(<MemoryRouter><VCDashboard /></MemoryRouter>);
    expect(screen.getByText("W002 Faculty List")).toBeInTheDocument();
    expect(screen.getByText("W002 Department List")).toBeInTheDocument();
    expect(screen.getAllByText("Faculty Management").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByText("Academic Reports"));
    expect(mocks.navigate).toHaveBeenCalledWith("/reports");
    fireEvent.click(screen.getByText("Advanced Analytics"));
    expect(mocks.navigate).toHaveBeenCalledWith("/analytics/advanced");
  });
});
