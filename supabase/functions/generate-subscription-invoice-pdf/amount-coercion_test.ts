// Regression test for the amount-coercion finding:
// generateInvoiceHtml() called .toFixed() directly on invoice.amount /
// invoice.total_amount. Those are DECIMAL columns, which PostgREST returns as
// JSON *strings* (e.g. "1200.00"), not numbers. Calling "1200.00".toFixed(2)
// throws "TypeError: ...toFixed is not a function", which the top-level catch
// turns into a 500 on EVERY invocation.
//
// It also hardcoded a "$" prefix. BrightPath bills tenants across 54 countries
// in their own ISO-4217 currency (subscription_invoices carries a `currency`
// column), so a KES or NGN invoice was rendered — and emailed — as US dollars.
//
// This file previously re-declared the coercion locally (its own renderAmount /
// renderTotal) and asserted against THOSE, so deleting the runtime coercion
// outright left every test green — it tested nothing. These tests now import the
// REAL formatters from invoice-amounts.ts, and assert the handler renders every
// money site through them.
//
// Run:
//   deno test --no-lock --no-check --allow-all \
//     supabase/functions/generate-subscription-invoice-pdf/amount-coercion_test.ts
import {
  assert,
  assertEquals,
  assertThrows,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import {
  DEFAULT_INVOICE_CURRENCY,
  formatInvoiceMoney,
  formatInvoiceTotal,
  normalizeCurrencyCode,
  resolveInvoiceTotal,
  toInvoiceAmount,
} from "./invoice-amounts.ts";

// ---------------------------------------------------------------------------
// Coercion — the 500-on-every-invocation bug.
// ---------------------------------------------------------------------------

Deno.test("amount-coercion: DECIMAL string values render without throwing", () => {
  // The exact PostgREST shape for DECIMAL columns: JSON strings.
  assertEquals(formatInvoiceMoney("1200.00", "USD"), "USD 1200.00");
  assertEquals(formatInvoiceMoney("0.50", "USD"), "USD 0.50");
  assertEquals(formatInvoiceTotal("1356.00", "1200.00", "USD"), "USD 1356.00");
  assertEquals(toInvoiceAmount("1200.00"), "1200.00");
  assertEquals(typeof toInvoiceAmount("1200.00"), "string");
});

Deno.test("amount-coercion: exact values beyond IEEE safe precision survive", () => {
  assertEquals(
    formatInvoiceMoney("99999999.99", "USD"),
    "USD 99999999.99",
  );
});

Deno.test("amount-coercion: missing or numeric money fails closed", () => {
  assertThrows(() => formatInvoiceMoney(undefined, "USD"), Error);
  assertThrows(() => formatInvoiceMoney(null, "USD"), Error);
  assertThrows(() => formatInvoiceMoney("", "USD"), Error);
  assertThrows(
    () => formatInvoiceMoney(1200 as unknown as string, "USD"),
    Error,
  );
});

Deno.test("amount-coercion: total falls back to amount then to 0", () => {
  // total_amount missing -> use amount (string)
  assertEquals(formatInvoiceTotal(undefined, "1200.00", "USD"), "USD 1200.00");
  assertEquals(formatInvoiceTotal(null, "1200.00", "USD"), "USD 1200.00");
  assertEquals(resolveInvoiceTotal(null, "1200.00"), "1200.00");
  // both missing is corrupt financial state, never a fabricated zero.
  assertThrows(
    () => formatInvoiceTotal(undefined, undefined, "USD"),
    Error,
  );
  // an explicit zero total is NOT "missing" — it must not fall back to amount.
  assertEquals(formatInvoiceTotal("0.00", "1200.00", "USD"), "USD 0.00");
});

Deno.test("amount-coercion: malformed money fails closed", () => {
  assertThrows(() => formatInvoiceMoney("not-a-number", "USD"), Error);
  assertThrows(
    () => formatInvoiceTotal("oops", "also-oops", "USD"),
    Error,
  );
});

// ---------------------------------------------------------------------------
// Currency — a tenant's invoices may be in KES, NGN, USD or others.
// ---------------------------------------------------------------------------

Deno.test("currency: the invoice's OWN stored currency is rendered, not a hardcoded $", () => {
  assertEquals(formatInvoiceMoney("1200.00", "KES"), "KES 1200.00");
  assertEquals(formatInvoiceMoney("1200.00", "NGN"), "NGN 1200.00");
  assertEquals(formatInvoiceTotal("1356.00", "1200.00", "ZAR"), "ZAR 1356.00");
  // A dollar sign in front of a KES amount misstates what the tenant owes.
  assert(!formatInvoiceMoney("1200.00", "KES").includes("$"));
});

Deno.test("currency: codes are normalized to upper-case ISO-4217", () => {
  assertEquals(normalizeCurrencyCode("kes"), "KES");
  assertEquals(normalizeCurrencyCode(" ngn "), "NGN");
});

Deno.test("currency: a missing or malformed code falls back to the column default", () => {
  assertEquals(DEFAULT_INVOICE_CURRENCY, "USD");
  assertEquals(normalizeCurrencyCode(null), "USD");
  assertEquals(normalizeCurrencyCode(undefined), "USD");
  assertEquals(normalizeCurrencyCode(""), "USD");
  assertEquals(normalizeCurrencyCode("DOLLARS"), "USD");
  assertEquals(normalizeCurrencyCode(42), "USD");
});

Deno.test("currency: a code carrying markup can never reach the emailed HTML", () => {
  // The invoice HTML is mailed to a request-supplied recipient, so any stored
  // value interpolated into it must be inert. A strict 3-letter code is.
  assertEquals(normalizeCurrencyCode("<img src=x onerror=alert(1)>"), "USD");
  assertEquals(normalizeCurrencyCode('US"'), "USD");
});

// ---------------------------------------------------------------------------
// WIRING — every money site in the handler must go through these formatters.
// ---------------------------------------------------------------------------

const renderingSource = await Deno.readTextFile(
  new URL("./invoice-rendering.ts", import.meta.url),
);

Deno.test("wiring: invoice HTML renders all money through invoice-amounts.ts", () => {
  assert(
    renderingSource.includes('from "./invoice-amounts.ts"'),
    "the runtime renderer must import the shared money formatters",
  );
  assert(
    renderingSource.includes(
      "formatInvoiceMoney(invoice.amount, breakdown.currency)",
    ),
    "the line item and subtotal must be formatted with the invoice currency",
  );
  assert(
    renderingSource.includes("formatInvoiceTotal(") &&
      renderingSource.includes("invoice.total_amount,") &&
      renderingSource.includes("breakdown.currency,"),
    "the total must be formatted with the invoice currency",
  );
  assert(
    renderingSource.includes("formatInvoiceMoney(") &&
      renderingSource.includes('invoice.tax_amount ?? "0.00"') &&
      renderingSource.includes("breakdown.currency"),
    "tax must be formatted with the invoice currency",
  );
});

Deno.test("wiring: no raw .toFixed() or hardcoded currency symbol survives in the template", () => {
  assertEquals(
    renderingSource.includes(".toFixed("),
    false,
    "raw .toFixed() on a DECIMAL string is the 500 bug — coerce in invoice-amounts.ts",
  );
  assertEquals(
    /\$\$\{/.test(renderingSource),
    false,
    "a hardcoded $ prefix misstates a KES/NGN invoice",
  );
});
