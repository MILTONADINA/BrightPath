import {
  assert,
  assertEquals,
  assertThrows,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  generateInvoiceHtml,
  InvalidInvoiceBreakdownError,
  prepareInvoiceBreakdown,
  type SubscriptionInvoice,
} from "./invoice-rendering.ts";

const BASE: SubscriptionInvoice = {
  id: "invoice-12345678",
  invoice_number: "SUB-1001",
  amount: "100.00",
  tax_amount: "16.00",
  total_amount: "116.00",
  currency: "KES",
  status: "pending",
  due_date: "2026-09-01",
  created_at: "2026-08-24T15:30:00Z",
  billing_period_start: "2026-08-01",
  billing_period_end: "2026-08-31",
  line_items: [
    { description: "School plan <August>", amount: "100.00", currency: "KES" },
  ],
  tenant: { name: "A & B Academy", timezone: "Africa/Nairobi" },
};

Deno.test("invoice HTML renders every authoritative line and billing period", () => {
  const invoice: SubscriptionInvoice = {
    ...BASE,
    amount: "108.25",
    tax_amount: "0.00",
    total_amount: "108.25",
    line_items: [
      { description: "Core plan", amount: "100.00" },
      { description: "SMS overage", amount: "8.25" },
    ],
  };
  const html = generateInvoiceHtml(invoice);
  assert(html.includes("Core plan"));
  assert(html.includes("SMS overage"));
  assert(html.includes("8/1/2026 — 8/31/2026"));
  assert(html.includes("KES 100.00"));
  assert(html.includes("KES 8.25"));
  assertEquals(html.includes("Monthly Plan"), false);
});

Deno.test("stored descriptions and tenant names are escaped", () => {
  const html = generateInvoiceHtml(BASE);
  assert(html.includes("School plan &lt;August&gt;"));
  assert(html.includes("A &amp; B Academy"));
  assertEquals(html.includes("School plan <August>"), false);
});

Deno.test("invoice creation date uses the authoritative tenant timezone", () => {
  const html = generateInvoiceHtml({
    ...BASE,
    created_at: "2026-08-24T22:30:00Z",
  });
  assert(html.includes("<strong>Date:</strong> 8/25/2026"));
  assertEquals(html.includes("<strong>Date:</strong> 8/24/2026"), false);
});

Deno.test("invoice rendering fails closed without tenant calendar context", () => {
  assertThrows(
    () => generateInvoiceHtml({ ...BASE, tenant: { name: "No zone" } }),
    InvalidInvoiceBreakdownError,
  );
});

Deno.test("exact decimal validation accepts line sum equal to subtotal or total", () => {
  assertEquals(prepareInvoiceBreakdown(BASE).total, 11600n);
  assertEquals(
    prepareInvoiceBreakdown({
      ...BASE,
      line_items: [
        { description: "Plan", amount: "100.00" },
        { description: "Tax", amount: "16.00" },
      ],
    }).total,
    11600n,
  );
});

Deno.test("mismatched, imprecise, or cross-currency lines fail closed", () => {
  const invalid = [
    { ...BASE, line_items: [{ description: "Wrong", amount: "99.99" }] },
    { ...BASE, line_items: [{ description: "Precise", amount: "100.001" }] },
    {
      ...BASE,
      line_items: [{
        description: "Wrong unit",
        amount: "100.00",
        currency: "USD",
      }],
    },
    { ...BASE, line_items: [] },
    { ...BASE, total_amount: "115.99" },
  ];
  for (const invoice of invalid) {
    assertThrows(
      () => prepareInvoiceBreakdown(invoice),
      InvalidInvoiceBreakdownError,
    );
  }
});

Deno.test("invalid or reversed authoritative billing dates fail closed", () => {
  for (
    const invoice of [
      { ...BASE, billing_period_start: "2026-02-30" },
      { ...BASE, billing_period_start: "2026-09-01" },
    ]
  ) {
    assertThrows(
      () => prepareInvoiceBreakdown(invoice),
      InvalidInvoiceBreakdownError,
    );
  }
});
