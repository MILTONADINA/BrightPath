import { describe, expect, it } from "vitest";
import {
  formatFeeAggregate,
  feeCurrencyUnitLabel,
  formatStoredFeeBalance,
  formatStoredFeeMoney,
  normalizeCurrencyCode,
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

  it("converts valid Decimal wire strings for number-only payment controls", () => {
    expect(parseStoredFeeNumber("30000.00")).toBe(30000);
    expect(parseStoredFeeNumber("1e3")).toBeNull();
    expect(parseStoredFeeNumber(750.25)).toBe(750.25);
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
