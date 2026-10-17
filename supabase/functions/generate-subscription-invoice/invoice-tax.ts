export interface InvoiceTaxConfig {
  enabled: boolean;
  type: "vat" | "sales" | "gst" | "custom";
  rate: number;
  includedInPrice: boolean;
  taxNumber: string;
  displayOnInvoice: boolean;
}

export const DEFAULT_INVOICE_TAX_CONFIG: InvoiceTaxConfig = {
  enabled: false,
  type: "vat",
  rate: 0,
  includedInPrice: false,
  taxNumber: "",
  displayOnInvoice: true,
};

type InvoiceDb = {
  // deno-lint-ignore no-explicit-any
  from(table: string): any;
};

function objectValue(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object"
    ? value as Record<string, unknown>
    : {};
}

/** Keep the edge default and accepted shape identical to the NestJS builder. */
export function normalizeInvoiceTaxConfig(raw: unknown): InvoiceTaxConfig {
  const value = objectValue(raw);
  const rate = value.rate;
  const validRate = typeof rate === "number" && Number.isFinite(rate) &&
    rate >= 0 && rate <= 100;
  const type = value.type;
  return {
    enabled: typeof value.enabled === "boolean"
      ? value.enabled
      : DEFAULT_INVOICE_TAX_CONFIG.enabled,
    type: type === "sales" || type === "gst" || type === "custom" ||
        type === "vat"
      ? type
      : DEFAULT_INVOICE_TAX_CONFIG.type,
    rate: validRate ? rate : DEFAULT_INVOICE_TAX_CONFIG.rate,
    includedInPrice: typeof value.includedInPrice === "boolean"
      ? value.includedInPrice
      : DEFAULT_INVOICE_TAX_CONFIG.includedInPrice,
    taxNumber: typeof value.taxNumber === "string"
      ? value.taxNumber
      : DEFAULT_INVOICE_TAX_CONFIG.taxNumber,
    displayOnInvoice: typeof value.displayOnInvoice === "boolean"
      ? value.displayOnInvoice
      : DEFAULT_INVOICE_TAX_CONFIG.displayOnInvoice,
  };
}

/** A failed settings read is unavailable, never permission to assume no tax. */
export async function loadTenantInvoiceTaxConfig(
  db: InvoiceDb,
  tenantId: string,
): Promise<InvoiceTaxConfig> {
  const { data, error } = await db
    .from("tenants")
    .select("settings")
    .eq("id", tenantId)
    .maybeSingle();
  if (error || !data) {
    throw new Error(
      `tenant tax settings read failed for ${tenantId}: ${
        (error as { message?: string } | null)?.message ?? "tenant missing"
      }`,
    );
  }
  return normalizeInvoiceTaxConfig(
    objectValue(data.settings).taxConfig,
  );
}

function decimalRatio(
  value: number,
): { numerator: bigint; denominator: bigint } {
  const match = String(value).toLowerCase().match(
    /^(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/,
  );
  if (!match) throw new Error("Tax rate is not a finite decimal");
  const fraction = match[2] ?? "";
  const exponent = Number(match[3] ?? 0); // justified: dimensionless base-10 exponent parsed after the tax-rate grammar match.
  const digits = BigInt(`${match[1]}${fraction}`);
  const scale = fraction.length - exponent;
  return scale >= 0
    ? { numerator: digits, denominator: 10n ** BigInt(scale) }
    : { numerator: digits * 10n ** BigInt(-scale), denominator: 1n };
}

function moneyCents(value: unknown): bigint {
  const text = typeof value === "number" && Number.isFinite(value)
    ? String(value)
    : typeof value === "string"
    ? value.trim()
    : "";
  const match = text.match(/^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/);
  if (!match) {
    throw new Error("Subscription price must be exact major-unit money");
  }
  return BigInt(match[1]) * 100n + BigInt((match[2] ?? "").padEnd(2, "0"));
}

function roundedRatio(numerator: bigint, denominator: bigint): bigint {
  if (denominator <= 0n) throw new Error("Invalid tax denominator");
  return (numerator * 2n + denominator) / (denominator * 2n);
}

function money(cents: bigint): string {
  const whole = cents / 100n;
  const fraction = String(cents % 100n).padStart(2, "0");
  return `${whole}.${fraction}`;
}

export interface SubscriptionInvoicePricing {
  amount: string;
  taxAmount: string;
  totalAmount: string;
  lineItems: Array<Record<string, unknown>>;
}

/** Exact half-up parity with backend buildPlanInvoiceData. */
export function priceSubscriptionInvoice(input: {
  planInstanceId: string;
  listedAmount: unknown;
  periodStart: string;
  periodEnd: string;
  taxConfig: InvoiceTaxConfig;
}): SubscriptionInvoicePricing {
  const listed = moneyCents(input.listedAmount);
  const rate = decimalRatio(input.taxConfig.rate);
  const taxable = input.taxConfig.enabled && rate.numerator !== 0n;
  let amount = listed;
  let total = listed;
  if (taxable && input.taxConfig.includedInPrice) {
    amount = roundedRatio(
      listed * 100n * rate.denominator,
      100n * rate.denominator + rate.numerator,
    );
  } else if (taxable) {
    total += roundedRatio(
      listed * rate.numerator,
      100n * rate.denominator,
    );
  }
  const taxAmount = total - amount;
  const taxSnapshot = {
    enabled: input.taxConfig.enabled,
    type: input.taxConfig.type,
    rate: input.taxConfig.rate,
    included_in_price: input.taxConfig.includedInPrice,
    tax_number: input.taxConfig.taxNumber,
    display_on_invoice: input.taxConfig.displayOnInvoice,
  };
  const lineItems: Array<Record<string, unknown>> = [{
    plan_instance_id: input.planInstanceId,
    description: `Subscription ${input.periodStart} to ${input.periodEnd}`,
    quantity: 1,
    unit_price: money(amount),
    amount: money(amount),
    tax_snapshot: taxSnapshot,
  }];
  if (taxable && input.taxConfig.displayOnInvoice) {
    lineItems.push({
      description:
        `${input.taxConfig.type.toUpperCase()} (${input.taxConfig.rate}%)`,
      quantity: 1,
      unit_price: money(taxAmount),
      amount: money(taxAmount),
      tax_number: input.taxConfig.taxNumber,
    });
  }
  return {
    amount: money(amount),
    taxAmount: money(taxAmount),
    totalAmount: money(total),
    lineItems,
  };
}
