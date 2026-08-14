import {
  assertEquals,
  assertThrows,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  deriveSubscriptionInvoiceRefundStatus,
} from "./subscription-refund-coverage.ts";

Deno.test("exact Decimal coverage derives partial, refunded, and paid", () => {
  assertEquals(
    deriveSubscriptionInvoiceRefundStatus("500.00", "400.00"),
    "partial",
  );
  assertEquals(
    deriveSubscriptionInvoiceRefundStatus("500.00", "0.00"),
    "refunded",
  );
  assertEquals(
    deriveSubscriptionInvoiceRefundStatus("500.00", "500.00"),
    "paid",
  );
});

Deno.test("coverage derivation rejects float-like or malformed inputs", () => {
  assertThrows(() => deriveSubscriptionInvoiceRefundStatus("500", "NaN"));
  assertThrows(() => deriveSubscriptionInvoiceRefundStatus("0.00", "0.00"));
});
