import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConnectBankAccountDialog } from "@/components/finance/ConnectBankAccountDialog";

const dialogHarness = vi.hoisted(() => ({
  availability: "ready" as "ready" | "pending" | "error",
  createBankAccountManual: vi.fn(),
  refetchTenantConfig: vi.fn(),
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ profile: { id: "user-1", tenant_id: "tenant-1" } }),
}));

vi.mock("@/hooks/useTenantConfig", () => ({
  useTenantConfig: () => ({
    currency: { code: "NGN" },
    availability: dialogHarness.availability,
    refetch: dialogHarness.refetchTenantConfig,
  }),
}));

vi.mock("@/lib/api/financial", () => ({
  createBankAccountManual: dialogHarness.createBankAccountManual,
}));

vi.mock("@/components/finance/ManualEntryTabContent", () => ({
  ManualEntryTabContent: ({ formData, setFormData }: any) => (
    <div>
      <span>Manual currency: {formData.currency}</span>
      <button
        onClick={() =>
          setFormData({
            name: " Operating Account ",
            bank_name: " Example Bank ",
            account_number: " 00123456 ",
            currency: "GHS",
          })
        }
      >
        Complete manual details
      </button>
    </div>
  ),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

function renderDialog(
  props: Partial<ComponentProps<typeof ConnectBankAccountDialog>> = {},
) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const onOpenChange = props.onOpenChange ?? vi.fn();
  render(
    <QueryClientProvider client={client}>
      <ConnectBankAccountDialog open onOpenChange={onOpenChange} {...props} />
    </QueryClientProvider>,
  );
  return { onOpenChange };
}

describe("ConnectBankAccountDialog", () => {
  beforeEach(() => {
    dialogHarness.availability = "ready";
    dialogHarness.createBankAccountManual.mockReset();
    dialogHarness.createBankAccountManual.mockResolvedValue({ id: "account-new" });
    dialogHarness.refetchTenantConfig.mockReset();
  });

  it("renders no dialog when closed", () => {
    renderDialog({ open: false });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("labels and explains the supported manual workflow truthfully", async () => {
    renderDialog();
    expect(screen.getByRole("heading", { name: "Add Bank Account" })).toBeInTheDocument();
    expect(screen.getByText(/Automated bank feeds are not available/i)).toBeInTheDocument();
    expect(await screen.findByText("Manual currency: NGN")).toBeInTheDocument();
    expect(screen.queryByText(/Plaid/i)).not.toBeInTheDocument();
  });

  it("closes from Cancel without issuing a mutation", () => {
    const { onOpenChange } = renderDialog();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(dialogHarness.createBankAccountManual).not.toHaveBeenCalled();
  });

  it("trims and submits the complete manual account contract", async () => {
    renderDialog();
    fireEvent.click(screen.getByRole("button", { name: "Complete manual details" }));
    fireEvent.click(screen.getByRole("button", { name: "Add Account" }));

    await waitFor(() =>
      expect(dialogHarness.createBankAccountManual).toHaveBeenCalledWith({
        account_name: "Operating Account",
        bank_name: "Example Bank",
        account_number: "00123456",
        currency: "GHS",
      }),
    );
  });

  it("keeps submission closed on config failure until an explicit currency is supplied", () => {
    dialogHarness.availability = "error";
    renderDialog();

    expect(screen.getByText("Tenant currency unavailable")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add Account" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Retry tenant currency" }));
    expect(dialogHarness.refetchTenantConfig).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Complete manual details" }));
    expect(screen.getByRole("button", { name: "Add Account" })).toBeEnabled();
  });
});
