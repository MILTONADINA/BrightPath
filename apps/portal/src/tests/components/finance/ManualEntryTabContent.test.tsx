import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  ManualEntryTabContent,
  type ManualFormData,
} from "@/components/finance/ManualEntryTabContent";

const form: ManualFormData = {
  name: "Main Account",
  bank_name: "KCB",
  account_number: "001234567890",
  currency: "KES",
};

describe("ManualEntryTabContent", () => {
  it("shows only fields persisted by the canonical account contract", () => {
    render(<ManualEntryTabContent formData={form} setFormData={vi.fn()} />);

    expect(screen.getByLabelText("Account name *")).toHaveValue("Main Account");
    expect(screen.getByLabelText("Bank name *")).toHaveValue("KCB");
    expect(screen.getByLabelText("Account number *")).toHaveValue("001234567890");
    expect(screen.getByLabelText("Currency *")).toHaveTextContent("KES");
    expect(screen.queryByLabelText(/account type/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/opening balance/i)).not.toBeInTheDocument();
  });

  it("states the bank-feed boundary instead of promising transaction import", () => {
    render(<ManualEntryTabContent formData={form} setFormData={vi.fn()} />);
    expect(screen.getByText(/does not import bank-account transactions/i)).toBeInTheDocument();
  });

  it.each([
    ["Account name *", { name: "Payroll" }],
    ["Bank name *", { bank_name: "Ecobank" }],
    ["Account number *", { account_number: "0099" }],
  ])("propagates the %s edit", (label, expected) => {
    const setFormData = vi.fn();
    render(<ManualEntryTabContent formData={form} setFormData={setFormData} />);

    fireEvent.change(screen.getByLabelText(label), {
      target: { value: Object.values(expected)[0] },
    });
    expect(setFormData).toHaveBeenCalledWith({ ...form, ...expected });
  });

  it("offers the shared African currency catalog", async () => {
    render(<ManualEntryTabContent formData={form} setFormData={vi.fn()} />);
    fireEvent.mouseDown(screen.getByLabelText("Currency *"));

    expect(await screen.findByRole("option", { name: "NGN (Nigerian Naira)" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "GHS (Ghanaian Cedi)" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "ZAR (South African Rand)" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "SLE (Sierra Leonean Leone)" })).toBeInTheDocument();
  });
});
