// Regression test: initiate-mpesa-payment derived the charge amount from the
// invoice but never checked invoice.status. An already-'paid' invoice had no
// PENDING subscription_payments row, so the 2-minute double-tap guard let a
// stale portal 'Pay' button fire a fresh live Daraja STK push for the full
// amount again and insert a second payment row — collecting money against an
// already-settled invoice. The fix rejects terminal states (paid/cancelled/void)
// with a 409 INVOICE_NOT_PAYABLE, while keeping partial/draft/sent payable.
//
// Run: deno test --allow-read supabase/functions/initiate-mpesa-payment/payable-status_test.ts
import {
  assert,
  assertFalse,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { isTerminalInvoiceStatus } from "./payable-status.ts";

Deno.test("terminal statuses are rejected (the re-charge bug)", () => {
  assert(isTerminalInvoiceStatus("paid"));
  assert(isTerminalInvoiceStatus("PAID")); // case-insensitive
  assert(isTerminalInvoiceStatus("cancelled"));
  assert(isTerminalInvoiceStatus("void"));
  // 'refunded' is terminal too — stripe-webhook sets it on a full refund and the
  // completed-payments aggregation excludes the refunded row, so the balance
  // would otherwise resolve to the full total and double-charge the school.
  assert(isTerminalInvoiceStatus("refunded"));
  assert(isTerminalInvoiceStatus("REFUNDED"));
});

Deno.test("payable statuses stay chargeable (partial top-ups included)", () => {
  assertFalse(isTerminalInvoiceStatus("partial"));
  assertFalse(isTerminalInvoiceStatus("draft"));
  assertFalse(isTerminalInvoiceStatus("sent"));
  assertFalse(isTerminalInvoiceStatus("pending"));
  assertFalse(isTerminalInvoiceStatus("overdue"));
});

Deno.test("null/undefined/empty status is treated as payable (legacy/unset rows)", () => {
  assertFalse(isTerminalInvoiceStatus(undefined));
  assertFalse(isTerminalInvoiceStatus(null));
  assertFalse(isTerminalInvoiceStatus(""));
});

// Lock in that index.ts actually WIRES the guard and returns the 409 code.
const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("index.ts applies the terminal-status guard before charging", () => {
  assert(
    src.includes("isTerminalInvoiceStatus(invoice.status)"),
    "the terminal-status guard must be applied to the fetched invoice",
  );
  assert(
    src.includes("INVOICE_NOT_PAYABLE"),
    "a rejected invoice must return the INVOICE_NOT_PAYABLE code",
  );
  // The guard must run before the amount is derived / STK push is built.
  assert(
    src.indexOf("isTerminalInvoiceStatus(invoice.status)") <
      src.indexOf("const amount ="),
    "the guard must reject before deriving the charge amount",
  );
});

// The SAME re-charge bug applies to the sibling mobile-money initiators, which
// also derive the amount from the invoice and gate re-charges only with a
// 2-minute cooldown (no cooldown row exists once an invoice is terminal). Lock
// in that airtel + mtn wire the identical terminal-status guard before deriving
// the charge amount, so a stale 'Pay' button can never re-collect a settled
// subscription invoice.
for (const sibling of ["initiate-airtel-payment", "initiate-mtn-payment"]) {
  const siblingSrc = await Deno.readTextFile(
    new URL(`../${sibling}/index.ts`, import.meta.url),
  );

  Deno.test(`${sibling} applies the terminal-status guard before charging`, () => {
    assert(
      siblingSrc.includes("isTerminalInvoiceStatus(invoice.status)"),
      "the terminal-status guard must be applied to the fetched invoice",
    );
    assert(
      siblingSrc.includes("INVOICE_NOT_PAYABLE"),
      "a rejected invoice must return the INVOICE_NOT_PAYABLE code",
    );
    assert(
      siblingSrc.indexOf("isTerminalInvoiceStatus(invoice.status)") <
        siblingSrc.indexOf("const amount ="),
      "the guard must reject before deriving the charge amount",
    );
  });
}

// initiate-mtn-payment previously lacked the fail-closed finance-role gate that
// initiate-mpesa-payment / initiate-airtel-payment already enforce, so any
// authenticated tenant member (student/parent) could trigger a billable MTN
// request-to-pay push. Lock in that the gate is present.
Deno.test("initiate-mtn-payment enforces the finance-role gate", () => {
  const mtnSrc = Deno.readTextFileSync(
    new URL("../initiate-mtn-payment/index.ts", import.meta.url),
  );
  assert(
    mtnSrc.includes('.from("user_roles")'),
    "the caller's roles must be resolved from user_roles",
  );
  assert(
    mtnSrc.includes("hasFinanceRole") && mtnSrc.includes("FIN_ROLES"),
    "a fail-closed FIN_ROLES gate must reject non-finance callers",
  );
  // The gate must run before the invoice is charged.
  assert(
    mtnSrc.indexOf("hasFinanceRole") <
      mtnSrc.indexOf("const amount ="),
    "the role gate must reject before deriving the charge amount",
  );
});
