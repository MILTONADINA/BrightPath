import { describe, expect, it } from "vitest";
import {
  formatSubscriptionAggregate,
  formatSubscriptionMoney,
  resolveSubscriptionAggregateCurrency,
  resolveSubscriptionCurrency,
} from "@/lib/subscription-currency";

describe("subscription currency", () => {
  it("formats a value in its row currency", () => {
    expect(formatSubscriptionMoney(1250, "UGX")).toBe("USh 1,250");
  });

  it("uses the schema USD default only for a stored null", () => {
    expect(resolveSubscriptionCurrency(null)).toBe("USD");
    expect(formatSubscriptionMoney(1250, null)).toBe("$ 1,250");
  });

  it("fails closed for an absent wire currency", () => {
    expect(resolveSubscriptionCurrency(undefined)).toBeNull();
    expect(formatSubscriptionMoney(1250, undefined)).toBe("Currency unavailable");
  });

  it("formats a single-currency aggregate in that currency", () => {
    const rows = [{ currency: "GHS" }, { currency: "GHS" }];
    expect(resolveSubscriptionAggregateCurrency(rows)).toEqual({
      kind: "single",
      currency: "GHS",
    });
    expect(formatSubscriptionAggregate(3000, rows)).toBe("GH₵ 3,000");
  });

  it("refuses to stamp a currency on mixed rows", () => {
    const rows = [{ currency: "KES" }, { currency: "USD" }];
    expect(resolveSubscriptionAggregateCurrency(rows)).toEqual({ kind: "mixed" });
    expect(formatSubscriptionAggregate(3000, rows)).toBe("Mixed currencies");
  });
});
