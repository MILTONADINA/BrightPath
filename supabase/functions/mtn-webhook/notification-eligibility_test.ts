import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { isCreditedFeePayment } from "./notification-eligibility.ts";

Deno.test("only applied, non-quarantined fee cash is notification-eligible", () => {
  assertEquals(
    isCreditedFeePayment({
      status: "completed",
      invoice_id: "invoice-1",
      metadata: {},
    }),
    true,
  );
  assertEquals(
    isCreditedFeePayment({
      status: "completed",
      invoice_id: null,
      metadata: { needs_review: true },
    }),
    false,
  );
  assertEquals(
    isCreditedFeePayment({
      status: "pending",
      invoice_id: "invoice-1",
      metadata: {},
    }),
    false,
  );
});
