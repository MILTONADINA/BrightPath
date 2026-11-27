import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { formatReceiptMoney } from "./receipt-money.ts";

Deno.test("receipt money preserves exact Decimal strings beyond IEEE range", () => {
  assertEquals(
    formatReceiptMoney("90071992547409.91"),
    "90,071,992,547,409.91",
  );
  assertEquals(formatReceiptMoney("731.2"), "731.20");
  assertEquals(formatReceiptMoney("not-money"), null);
});
