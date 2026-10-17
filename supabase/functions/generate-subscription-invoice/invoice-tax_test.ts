import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  DEFAULT_INVOICE_TAX_CONFIG,
  loadTenantInvoiceTaxConfig,
  normalizeInvoiceTaxConfig,
  priceSubscriptionInvoice,
} from "./invoice-tax.ts";

const base = {
  planInstanceId: "plan-instance-1",
  periodStart: "2026-08-01",
  periodEnd: "2026-08-31",
};

Deno.test("missing tenant tax configuration defaults to no statutory charge", () => {
  assertEquals(
    normalizeInvoiceTaxConfig(undefined),
    DEFAULT_INVOICE_TAX_CONFIG,
  );
  const priced = priceSubscriptionInvoice({
    ...base,
    listedAmount: "1000.00",
    taxConfig: DEFAULT_INVOICE_TAX_CONFIG,
  });
  assertEquals(priced.amount, "1000.00");
  assertEquals(priced.taxAmount, "0.00");
  assertEquals(priced.totalAmount, "1000.00");
  assertEquals(priced.lineItems.length, 1);
});

Deno.test("exclusive tax matches the canonical plan-invoice breakdown", () => {
  const priced = priceSubscriptionInvoice({
    ...base,
    listedAmount: "1000.00",
    taxConfig: {
      enabled: true,
      type: "vat",
      rate: 16,
      includedInPrice: false,
      taxNumber: "P051234567A",
      displayOnInvoice: true,
    },
  });
  assertEquals(priced.amount, "1000.00");
  assertEquals(priced.taxAmount, "160.00");
  assertEquals(priced.totalAmount, "1160.00");
  assertEquals(priced.lineItems, [
    {
      plan_instance_id: "plan-instance-1",
      description: "Subscription 2026-08-01 to 2026-08-31",
      quantity: 1,
      unit_price: "1000.00",
      amount: "1000.00",
      tax_snapshot: {
        enabled: true,
        type: "vat",
        rate: 16,
        included_in_price: false,
        tax_number: "P051234567A",
        display_on_invoice: true,
      },
    },
    {
      description: "VAT (16%)",
      quantity: 1,
      unit_price: "160.00",
      amount: "160.00",
      tax_number: "P051234567A",
    },
  ]);
});

Deno.test("included tax extracts the net amount with exact half-up cents", () => {
  const included = priceSubscriptionInvoice({
    ...base,
    listedAmount: "1160.00",
    taxConfig: {
      enabled: true,
      type: "vat",
      rate: 16,
      includedInPrice: true,
      taxNumber: "",
      displayOnInvoice: false,
    },
  });
  assertEquals(included.amount, "1000.00");
  assertEquals(included.taxAmount, "160.00");
  assertEquals(included.totalAmount, "1160.00");
  assertEquals(included.lineItems.length, 1);

  const tie = priceSubscriptionInvoice({
    ...base,
    listedAmount: "0.05",
    taxConfig: {
      enabled: true,
      type: "sales",
      rate: 10,
      includedInPrice: false,
      taxNumber: "",
      displayOnInvoice: true,
    },
  });
  assertEquals(tie.taxAmount, "0.01");
  assertEquals(tie.totalAmount, "0.06");
});

function taxDb(result: { data: unknown; error: unknown }) {
  const calls: string[] = [];
  const query = {
    select(value: string) {
      calls.push(`select:${value}`);
      return this;
    },
    eq(column: string, value: string) {
      calls.push(`eq:${column}:${value}`);
      return this;
    },
    maybeSingle: () => Promise.resolve(result),
  };
  return {
    calls,
    db: {
      from(table: string) {
        calls.push(`from:${table}`);
        return query;
      },
    },
  };
}

Deno.test("tenant tax settings are loaded from the billed tenant", async () => {
  const { db, calls } = taxDb({
    data: {
      settings: {
        taxConfig: {
          enabled: true,
          type: "gst",
          rate: 7.5,
          includedInPrice: false,
          taxNumber: "GST-7",
          displayOnInvoice: true,
        },
      },
    },
    error: null,
  });
  const config = await loadTenantInvoiceTaxConfig(db, "tenant-1");
  assertEquals(config.rate, 7.5);
  assertEquals(config.type, "gst");
  assertEquals(calls, [
    "from:tenants",
    "select:settings",
    "eq:id:tenant-1",
  ]);
});

Deno.test("tenant settings outages fail closed instead of assuming zero tax", async () => {
  const { db } = taxDb({ data: null, error: { message: "pg down" } });
  await assertRejects(
    () => loadTenantInvoiceTaxConfig(db, "tenant-1"),
    Error,
    "tax settings read failed",
  );
});
