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
      src.indexOf("const amount = Number(invoice.total_amount)"),
    "the guard must reject before deriving the charge amount",
  );
});
