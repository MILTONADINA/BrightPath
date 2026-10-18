import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

const { creditNotes, fetchNextPage, mutateAsync, restartFromFirstPage, toastError, toastSuccess } = vi.hoisted(() => ({
  creditNotes: {
    data: [{
      id: "credit-1",
      student_id: "student-1",
      amount: "40.00",
      remaining_balance: "40.00",
      currency: "NGN",
      status: "active",
      created_at: "2026-08-01T00:00:00Z",
    }],
    snapshotConflict: false,
  },
  fetchNextPage: vi.fn(),
  mutateAsync: vi.fn(),
  restartFromFirstPage: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { error: toastError, success: toastSuccess },
}));

vi.mock("@/hooks/usePayments", () => ({
  useCreditNotes: () => ({
    data: creditNotes.data,
    isLoading: false,
    isError: false,
    error: null,
    hasNextPage: true,
    fetchNextPage,
    isFetchingNextPage: false,
    loadMoreError: null,
    restartFromFirstPage,
    snapshotConflict: creditNotes.snapshotConflict,
  }),
  useApplyCreditNote: () => ({ mutateAsync, isPending: false }),
}));

vi.mock("@mui/material", () => ({
  Box: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

vi.mock("@/components/ui/card", () => ({
  Card: ({ children }: any) => <section>{children}</section>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <header>{children}</header>,
  CardTitle: ({ children }: any) => <h2>{children}</h2>,
}));

vi.mock("@/components/ui/button", () => ({
  Button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));

vi.mock("@/components/ui/input", () => ({
  Input: (props: any) => <input {...props} />,
}));

vi.mock("@/components/ui/label", () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>,
}));

vi.mock("@/components/ui/select", () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <select
      aria-label="Apply to invoice"
      value={value}
      onChange={(event) => onValueChange(event.target.value)}
    >
      {children}
    </select>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: () => null,
  SelectValue: () => null,
}));

import { CreditNotesCard } from "@/components/finance/CreditNotesCard";

const invoices = [{
  id: "invoice-1",
  invoice_number: "INV-NG-1",
  status: "partial",
  currency: "NGN",
  total_amount: "100.00",
  paid_amount: "70.00",
  balance: "30.00",
}];

describe("CreditNotesCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    creditNotes.data = [{
      id: "credit-1",
      student_id: "student-1",
      amount: "40.00",
      remaining_balance: "40.00",
      currency: "NGN",
      status: "active",
      created_at: "2026-08-01T00:00:00Z",
    }];
    creditNotes.snapshotConflict = false;
    mutateAsync.mockResolvedValue({ success: true });
  });

  it("exposes active credit and a compatible unpaid invoice", () => {
    render(<CreditNotesCard studentId="student-1" invoices={invoices} />);
    expect(screen.getByText("Available Credit Notes")).toBeTruthy();
    expect(screen.getByRole("option", { name: /INV-NG-1/ })).toBeTruthy();
    expect(screen.getByText(/₦ 40 available/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Load older credits" }));
    expect(fetchNextPage).toHaveBeenCalledTimes(1);
  });

  it("derives redemption headroom from total minus paid despite a stale stored balance", () => {
    render(
      <CreditNotesCard
        studentId="student-1"
        invoices={[{ ...invoices[0], balance: "0.00" }]}
      />,
    );

    expect(
      screen.getByRole("option", { name: /INV-NG-1.*30/ }),
    ).toBeTruthy();
  });

  it("redeems a KES credit against a legacy null-currency KES invoice", async () => {
    creditNotes.data = [{ ...creditNotes.data[0], currency: "kes" }];
    render(
      <CreditNotesCard
        studentId="student-1"
        invoices={[{ ...invoices[0], currency: null }]}
      />,
    );

    fireEvent.change(screen.getByRole("combobox", { name: "Apply to invoice" }), {
      target: { value: "invoice-1" },
    });
    fireEvent.change(screen.getByLabelText("Amount"), {
      target: { value: "25.00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply Credit" }));

    await vi.waitFor(() =>
      expect(mutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          creditNoteId: "credit-1",
          invoiceId: "invoice-1",
          amount: "25.00",
        }),
      ),
    );
  });

  it("keeps an invalid stored currency unavailable for redemption", () => {
    creditNotes.data = [{ ...creditNotes.data[0], currency: "invalid" }];
    render(
      <CreditNotesCard
        studentId="student-1"
        invoices={[{ ...invoices[0], currency: "invalid" }]}
      />,
    );

    expect(screen.queryByRole("option", { name: /INV-NG-1/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Apply Credit" })).toBeDisabled();
  });

  it("retains one durable request UUID across an ambiguous apply retry", async () => {
    mutateAsync
      .mockRejectedValueOnce(new Error("response lost"))
      .mockResolvedValueOnce({ success: true, replayed: true });
    render(<CreditNotesCard studentId="student-1" invoices={invoices} />);

    fireEvent.change(screen.getByRole("combobox", { name: "Apply to invoice" }), {
      target: { value: "invoice-1" },
    });
    fireEvent.change(screen.getByLabelText("Amount"), {
      target: { value: "25.00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply Credit" }));
    await vi.waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("button", { name: "Apply Credit" }));
    await vi.waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(2));

    const first = mutateAsync.mock.calls[0][0];
    const retry = mutateAsync.mock.calls[1][0];
    expect(first).toMatchObject({
      creditNoteId: "credit-1",
      invoiceId: "invoice-1",
      amount: "25.00",
    });
    expect(first.clientRequestId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(retry.clientRequestId).toBe(first.clientRequestId);
  });

  it("quarantines stale credit actions until the list restarts", () => {
    creditNotes.snapshotConflict = true;
    render(<CreditNotesCard studentId="student-1" invoices={invoices} />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Previously loaded credits are hidden",
    );
    expect(screen.queryByRole("button", { name: "Apply Credit" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Restart credit notes" }));
    expect(restartFromFirstPage).toHaveBeenCalledTimes(1);
  });
});
