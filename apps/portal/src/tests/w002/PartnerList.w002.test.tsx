import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ role: "tvet_principal" }));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    profile: { tenant_id: "w002-tenant" },
    hasRole: (role: string) => role === mocks.role,
  }),
}));
vi.mock("@/lib/api/tvet", () => ({
  fetchPartners: vi.fn().mockResolvedValue([{
    id: "w002-partner-1", company_name: "W002 Industry Partner",
    industry_sector: "Tagged sector", max_attachment_slots: 7, is_active: true,
  }]),
  createPartner: vi.fn(), updatePartner: vi.fn(), deletePartner: vi.fn(),
}));
vi.mock("@/components/tvet/PartnerFormDialog", () => ({
  PartnerFormDialog: () => <button>Add Partner</button>,
}));
vi.mock("@/components/tvet/PartnerTable", () => ({
  PartnerTable: ({ partners }: any) => (
    <div><span>{partners[0]?.company_name}</span><button>Edit W002</button><button>Delete W002</button></div>
  ),
}));

import { PartnerList } from "@/components/tvet/PartnerList";

function renderList() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><PartnerList /></QueryClientProvider>);
}

describe("W002 standalone TVET partner controls", () => {
  beforeEach(() => { mocks.role = "tvet_principal"; });

  it("regression: the principal keeps list/create/edit but not admin-only delete", async () => {
    renderList();
    expect(await screen.findByText("W002 Industry Partner")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add Partner" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit W002 Industry Partner" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /delete/i })).not.toBeInTheDocument();
  });

  it("preservation: an administrator retains the destructive partner control", async () => {
    mocks.role = "admin";
    renderList();
    await waitFor(() => expect(screen.getByText("W002 Industry Partner")).toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Edit W002" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete W002" })).toBeInTheDocument();
  });
});
