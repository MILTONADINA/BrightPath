import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ role: "vice_chancellor" }));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    profile: { tenant_id: "w002-tenant" },
    hasRole: (role: string) => role === mocks.role,
  }),
}));
vi.mock("@/lib/api/university", () => ({
  fetchFaculties: vi.fn().mockResolvedValue([{
    id: "w002-faculty-1", code: "W002", name: "W002 Leadership Faculty",
    dean_id: null, dean: null,
  }]),
  fetchPotentialDeans: vi.fn().mockResolvedValue([]),
  createFaculty: vi.fn(), updateFaculty: vi.fn(), deleteFaculty: vi.fn(),
}));
vi.mock("@/components/university/FacultyFormDialog", () => ({
  FacultyFormDialog: () => <div data-testid="faculty-form" />,
}));
vi.mock("@/components/university/FacultyTable", () => ({
  FacultyTable: ({ faculties }: any) => (
    <div><span>{faculties[0]?.name}</span><button>Edit W002</button><button>Delete W002</button></div>
  ),
  FacultyDeleteDialog: () => <div data-testid="faculty-delete-dialog" />,
}));
vi.mock("@/components/ui/dialog", () => ({ DialogTrigger: ({ children }: any) => <>{children}</> }));

import { FacultyList } from "@/components/university/FacultyList";

function renderList() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><FacultyList /></QueryClientProvider>);
}

describe("W002 faculty mutation authority", () => {
  beforeEach(() => { mocks.role = "vice_chancellor"; });

  it("regression: leadership receives the tagged faculty data without rejected mutation controls", async () => {
    renderList();
    expect(await screen.findByText("W002 Leadership Faculty")).toBeInTheDocument();
    expect(screen.queryByText("Add Faculty")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit W002" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete W002" })).not.toBeInTheDocument();
  });

  it("preservation: an administrator keeps all three faculty mutation controls", async () => {
    mocks.role = "admin";
    renderList();
    await waitFor(() => expect(screen.getByText("W002 Leadership Faculty")).toBeInTheDocument());
    expect(screen.getByText("Add Faculty")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit W002" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete W002" })).toBeInTheDocument();
  });
});
