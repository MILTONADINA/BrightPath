import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { isCreditedFeeSettlement } from "./notification-eligibility.ts";

Deno.test("only exact canonical settled fee cash is notification-eligible", () => {
  assertEquals(
    isCreditedFeeSettlement({ state: "settled", error: null }),
    true,
  );
  assertEquals(
    isCreditedFeeSettlement({
      status: "completed",
      invoice_id: "invoice-1",
      metadata: {},
    }),
    false,
  );
  assertEquals(
    isCreditedFeeSettlement({ state: "quarantined", error: null }),
    false,
  );
  assertEquals(
    isCreditedFeeSettlement({ state: "unchanged", error: null }),
    false,
  );
  assertEquals(
    isCreditedFeeSettlement({
      state: "settled",
      error: null,
      status: "completed",
    }),
    false,
  );
});
