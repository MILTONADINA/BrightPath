import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const billingApi = vi.hoisted(() => ({
  fetchBillingInvoices: vi.fn(),
  fetchPaymentMethods: vi.fn(),
  downloadInvoice: vi.fn(),
  addPaymentMethod: vi.fn(),
  removePaymentMethod: vi.fn(),
  setDefaultPaymentMethod: vi.fn(),
}));
const downloadFile = vi.hoisted(() => vi.fn());

vi.mock("@/lib/api/tenant", () => billingApi);
vi.mock("@/lib/utils/download", () => ({ downloadFile }));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ profile: { id: "u1", tenant_id: "tenant-1" } }),
}));
const readContract = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/plan-features", () => ({
  readContract,
  planError: () => "Plan information is unavailable. Try again.",
}));
vi.mock("@/components/web-session/useStepUp", () => ({
  useStepUp: () => ({ runWithStepUp: (_purpose: string, run: () => unknown) => run() }),
}));
vi.mock("@/components/shared/ErrorState", () => ({
  ErrorState: ({ title, retry }: { title: string; retry?: () => void }) => (
    <div><span>{title}</span><button onClick={retry}>Retry billing</button></div>
  ),
}));

import OrganizationBilling from "@/pages/owner/OrganizationBilling";

const invoice = {
  id: "invoice-1", tenant_id: "tenant-1", invoice_number: "SUB-1001",
  amount: 4900, currency: "USD", status: "pending", due_date: "2026-08-31",
  billing_period_start: "2026-08-01", billing_period_end: "2026-08-31",
  created_at: "2026-08-01",
};
const paymentMethod = {
  id: "method-1", tenant_id: "tenant-1", type: "mpesa" as const,
  is_default: false, last_four: "1234", brand: "Safaricom", created_at: "2026-08-01",
};

const renderPage = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}><MemoryRouter><OrganizationBilling /></MemoryRouter></QueryClientProvider>,
  );
};

describe("OrganizationBilling", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    readContract.mockResolvedValue({
      school: "Unity School", plan_code: "price-list-v1", status: "contracted",
      started_at: "2026-08-01T00:00:00Z", expires_at: "2027-09-01T00:00:00Z", in_force: true,
    });
    billingApi.fetchBillingInvoices.mockResolvedValue([invoice]);
    billingApi.fetchPaymentMethods.mockResolvedValue([paymentMethod]);
    billingApi.downloadInvoice.mockResolvedValue("data:application/pdf;base64,invoice");
    billingApi.addPaymentMethod.mockResolvedValue({ ...paymentMethod, id: "method-2" });
    billingApi.removePaymentMethod.mockResolvedValue(undefined);
    billingApi.setDefaultPaymentMethod.mockResolvedValue(undefined);
  });

  it("renders live plan, invoice, and payment-method data", async () => {
    renderPage();
    expect(await screen.findByText("SUB-1001")).toBeTruthy();
    expect(await screen.findByText("Unity School · price-list-v1")).toBeTruthy();
    expect(screen.queryByText("No plan is in force.")).toBeNull();
    expect(screen.getByRole("link", { name: "Subscription standing and cancellation" }).getAttribute("href"))
      .toBe("/settings/billing/standing");
    expect(screen.getByText(/M-Pesa/)).toBeTruthy();
    expect(billingApi.fetchBillingInvoices).toHaveBeenCalledOnce();
    expect(billingApi.fetchPaymentMethods).toHaveBeenCalledOnce();
  });

  it("downloads the selected live invoice", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Download SUB-1001" }));

    await waitFor(() => expect(billingApi.downloadInvoice).toHaveBeenCalledWith("invoice-1"));
    expect(downloadFile).toHaveBeenCalledWith(
      "data:application/pdf;base64,invoice",
      "invoice-SUB-1001.pdf",
    );
  });

  it("adds, defaults, and removes saved payment methods through the live APIs", async () => {
    renderPage();
    await screen.findByText(/M-Pesa/);
    fireEvent.change(screen.getByLabelText("Last four digits"), { target: { value: "4242" } });
    fireEvent.click(screen.getByRole("button", { name: "Add payment method" }));
    fireEvent.click(screen.getByRole("button", { name: "Set M-Pesa default" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove M-Pesa" }));

    await waitFor(() => expect(billingApi.addPaymentMethod).toHaveBeenCalledWith({
      type: "card", is_default: false, last_four: "4242", brand: "card",
    }));
    expect(billingApi.setDefaultPaymentMethod).toHaveBeenCalledWith("method-1");
    expect(billingApi.removePaymentMethod).toHaveBeenCalledWith("method-1");
  });

  it("fails closed with a retry control when billing reads fail", async () => {
    billingApi.fetchBillingInvoices.mockRejectedValueOnce(new Error("billing offline"));
    renderPage();

    expect(await screen.findByText("Billing data unavailable")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retry billing" }));
    await waitFor(() => expect(billingApi.fetchBillingInvoices).toHaveBeenCalledTimes(2));
    expect(screen.queryByText("No invoices yet")).toBeNull();
  });

  it("distinguishes genuine empty billing data from a read failure", async () => {
    billingApi.fetchBillingInvoices.mockResolvedValueOnce([]);
    billingApi.fetchPaymentMethods.mockResolvedValueOnce([]);
    renderPage();

    expect(await screen.findByText("No invoices yet")).toBeTruthy();
    expect(screen.getByText("No saved payment methods")).toBeTruthy();
    expect(screen.queryByText("Billing data unavailable")).toBeNull();
  });

  it("says no plan is in force when the owner has no contract (J108)", async () => {
    readContract.mockResolvedValue(null);
    renderPage();

    expect(await screen.findByText("No plan is in force.")).toBeTruthy();
    expect(screen.queryByText(/State:/)).toBeNull();
  });

  it("shows every included feature, page by page (J108)", async () => {
    const page = (features: string[], features_next: string | null) => ({
      school: "Unity School", plan_code: "price-list-v1", status: "contracted", features, features_next,
      started_at: "2026-08-01T00:00:00Z", expires_at: "2027-09-01T00:00:00Z", in_force: true,
    });
    readContract.mockImplementation((after?: string) => Promise.resolve(
      after === "labs" ? page(["Old switch (2019)"], null) : page(["grades", "labs"], "labs")));
    renderPage();
    expect(await screen.findByText("Included features: grades, labs")).toBeTruthy();
    readContract.mockRejectedValueOnce(new Error("offline"));
    fireEvent.click(screen.getByRole("button", { name: "Show more features" }));
    expect(await screen.findByText("Plan information is unavailable. Try again.")).toBeTruthy();
    // What was read stays on the screen, and the rest can be asked for again.
    expect(screen.getByText("Included features: grades, labs")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Show more features" }));
    expect(await screen.findByText("Included features: grades, labs, Old switch (2019)")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Show more features" })).toBeNull();
  });
});
