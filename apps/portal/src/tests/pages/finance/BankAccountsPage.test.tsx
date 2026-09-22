import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import BankAccountsPage from "@/pages/finance/BankAccountsPage";

const bankHarness = vi.hoisted(() => ({
  accounts: [
    {
      id: "acc-1",
      tenant_id: "tenant-1",
      account_name: "Operations",
      account_number: "12345678",
      bank_name: "Equity Bank",
      currency: "KES",
      is_primary: true,
      created_at: "2026-01-01T00:00:00.000Z",
    },
  ],
  error: null as Error | null,
  isLoading: false,
  refetch: vi.fn(),
}));

vi.mock("@/hooks/useBankAccounts", () => ({
  useBankAccounts: () => ({
    data: bankHarness.accounts,
    error: bankHarness.error,
    isLoading: bankHarness.isLoading,
    refetch: bankHarness.refetch,
  }),
}));

vi.mock("@/components/shared/PageHeader", () => ({
  PageHeader: ({ title, description, actions }: any) => (
    <header>
      <h1>{title}</h1>
      <p>{description}</p>
      {actions}
    </header>
  ),
}));

vi.mock("@/components/shared/ErrorState", () => ({
  ErrorState: ({ title, retry }: any) => (
    <div>
      <span>{title}</span>
      <button onClick={retry}>Retry accounts</button>
    </div>
  ),
}));

vi.mock("@/components/finance/ConnectBankAccountDialog", () => ({
  ConnectBankAccountDialog: ({ open }: { open: boolean }) =>
    open ? <div role="dialog">Manual bank-account form</div> : null,
}));

describe("BankAccountsPage", () => {
  beforeEach(() => {
    bankHarness.accounts = [
      {
        id: "acc-1",
        tenant_id: "tenant-1",
        account_name: "Operations",
        account_number: "12345678",
        bank_name: "Equity Bank",
        currency: "KES",
        is_primary: true,
        created_at: "2026-01-01T00:00:00.000Z",
      },
    ];
    bankHarness.error = null;
    bankHarness.isLoading = false;
    bankHarness.refetch.mockReset();
  });

  it("renders the real manual directory without inventing feed-derived data", () => {
    render(<BankAccountsPage />);

    expect(screen.getByRole("heading", { name: "Bank Accounts" })).toBeInTheDocument();
    expect(screen.getByText("Operations")).toBeInTheDocument();
    expect(screen.getByText("•••• 5678")).toBeInTheDocument();
    expect(screen.queryByText("12345678")).not.toBeInTheDocument();
    expect(screen.getByText(/Automated bank feeds, balances, and transaction history are not currently available/i))
      .toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /sync/i })).not.toBeInTheDocument();
    expect(screen.queryByText("Recent Transactions")).not.toBeInTheDocument();
    expect(screen.queryByText("Last Synced")).not.toBeInTheDocument();
  });

  it("opens the supported manual account workflow", () => {
    render(<BankAccountsPage />);
    fireEvent.click(screen.getByRole("button", { name: "Add bank account" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Manual bank-account form");
  });

  it("renders a read failure as an error and retries only the authoritative account list", () => {
    bankHarness.error = new Error("offline");
    render(<BankAccountsPage />);

    expect(screen.getByText("Failed to load bank accounts")).toBeInTheDocument();
    expect(screen.queryByText("Configured accounts")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry accounts" }));
    expect(bankHarness.refetch).toHaveBeenCalledTimes(1);
  });
});
