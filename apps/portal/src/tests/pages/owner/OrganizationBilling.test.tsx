import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import React from "react";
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
vi.mock("@/hooks/usePlanGating", () => ({
  useTenantPlan: () => ({
    data: {
      id: "sub-1", plan_tier: "growth", status: "active",
      started_at: "2026-08-01", expires_at: "2026-09-01", billing_cycle: "monthly",
    },
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
  usePlanDefinitions: () => ({
    data: [{ id: "plan-1", name: "Growth", monthly_price: 49, is_active: true }],
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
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
    <QueryClientProvider client={client}><OrganizationBilling /></QueryClientProvider>,
  );
};

describe("OrganizationBilling", () => {
  beforeEach(() => {
    vi.clearAllMocks();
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
    expect(screen.getByText("Growth")).toBeTruthy();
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
});
