import { describe, expect, it } from "vitest";
import {
  aggregateStoredFeeLedger,
  deriveStoredFeeBalance,
  formatFeeAggregate,
  feeCurrencyUnitLabel,
  formatStoredFeeBalance,
  formatStoredFeeMoney,
  normalizeCurrencyCode,
  isSupportedCurrencyCode,
  parseStoredFeeNumber,
  resolveFeeAggregateCurrency,
  resolveNamedFeeCurrency,
} from "@/lib/fee-currency";

describe("fee currency helpers", () => {
  it("normalizes valid codes without accepting malformed values", () => {
    expect(normalizeCurrencyCode(" ngn ")).toBe("NGN");
    expect(normalizeCurrencyCode("NG")).toBeNull();
    expect(normalizeCurrencyCode('"><')).toBeNull();
  });

  it("validates normalized codes against the supported ISO-4217 catalog", () => {
    expect(isSupportedCurrencyCode("KES")).toBe(true);
    expect(isSupportedCurrencyCode(" ngn ")).toBe(true);
    expect(isSupportedCurrencyCode("ZZZ")).toBe(false);
  });

  it("fails closed when an aggregate endpoint omits its named currency", () => {
    expect(resolveNamedFeeCurrency(" ngn ")).toEqual({ kind: "single", currency: "NGN" });
    expect(resolveNamedFeeCurrency(null)).toEqual({ kind: "unavailable" });
    expect(feeCurrencyUnitLabel({ kind: "single", currency: "NGN" })).toBe("NGN");
    expect(feeCurrencyUnitLabel({ kind: "unavailable" })).toBe("currency unavailable");
  });

  it("honors the documented legacy NULL-as-KES rule but not an absent field", () => {
    expect(formatStoredFeeMoney("15000.00", null)).toBe("KSh 15,000");
    expect(formatStoredFeeMoney(15000, undefined)).toBe("Currency unavailable");
    expect(formatStoredFeeMoney(null, "NGN")).toBe("Amount unavailable");
    expect(formatStoredFeeMoney(" ", "NGN")).toBe("Amount unavailable");
    expect(formatStoredFeeMoney("1e3", "NGN")).toBe("Amount unavailable");
    expect(formatStoredFeeBalance(15000, 5000, "NGN")).toBe("₦ 10,000");
    expect(formatStoredFeeBalance("", 5000, "NGN")).toBe("Amount unavailable");
  });

  /**
   * INV-TRUTH-002: the stored `invoices.balance` column has no DEFAULT and no
   * generated expression, and the `/finance/*` endpoints return the raw row,
   * so readers must derive the outstanding amount. An underivable balance is
   * null — NEVER 0, which would present an unread debt as a settled invoice.
   */
  it("derives outstanding from the ledger and fails closed", () => {
    expect(deriveStoredFeeBalance("50000.00", "20000.00")).toBe("30000.00");
    // A stored NULL amount_paid is a real zero: the column defaults to 0.
    expect(deriveStoredFeeBalance(50000, null)).toBe("50000.00");
    expect(deriveStoredFeeBalance(null, 20000)).toBeNull();
    expect(deriveStoredFeeBalance(50000, undefined)).toBeNull();
    expect(deriveStoredFeeBalance("not-a-number", 0)).toBeNull();
  });

  it("aggregates Decimal wire amounts exactly and fails closed on an incomplete row", () => {
    expect(aggregateStoredFeeLedger([
      { total_amount: "100.30", paid_amount: "100.20" },
      { total_amount: "0.20", paid_amount: "0.10" },
    ])).toEqual({
      totalInvoiced: "100.50",
      totalPaid: "100.30",
      totalOutstanding: "0.20",
    });
    expect(aggregateStoredFeeLedger([
      { total_amount: "100.30", paid_amount: undefined },
    ])).toEqual({
      totalInvoiced: null,
      totalPaid: null,
      totalOutstanding: null,
    });
  });

  it("converts valid Decimal wire strings for number-only payment controls", () => {
    expect(parseStoredFeeNumber("30000.00")).toBe(30000);
    expect(parseStoredFeeNumber("1e3")).toBeNull();
    expect(parseStoredFeeNumber(750.25)).toBe(750.25);
    expect(parseStoredFeeNumber("90071992547409.92")).toBeNull();
  });

  it("formats only single-currency aggregates", () => {
    const single = resolveFeeAggregateCurrency([
      { currency: "NGN" },
      { currency: "ngn" },
    ]);
    const mixed = resolveFeeAggregateCurrency([
      { currency: "NGN" },
      { currency: "USD" },
    ]);

    expect(formatFeeAggregate(15000, single)).toBe("₦ 15,000");
    expect(formatFeeAggregate(15000, mixed)).toBe("Mixed currencies");
  });

  it("fails closed when rows are incomplete, malformed, or truncated", () => {
    expect(resolveFeeAggregateCurrency([{ currency: undefined }]).kind).toBe("unavailable");
    expect(resolveFeeAggregateCurrency([{ currency: "NGN" }], false).kind).toBe("unavailable");
    expect(formatFeeAggregate(10, { kind: "unavailable" })).toBe("Currency unavailable");
  });
});
