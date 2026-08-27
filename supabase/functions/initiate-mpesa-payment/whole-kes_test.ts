import {
  assert,
  assertEquals,
  assertFalse,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { isWholeKesAmount } from "./whole-kes.ts";

Deno.test("REGRESSION: Daraja amounts are whole KES or rejected, never rounded", () => {
  assert(isWholeKesAmount(481));
  assertFalse(isWholeKesAmount(480.5));
  assertFalse(isWholeKesAmount(350.25));
  assertFalse(isWholeKesAmount(0));
});

Deno.test("REGRESSION: initiator preserves the accepted amount exactly", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  assert(source.includes("positiveWholeProviderUnits(outstandingAmount)"));
  assert(source.includes("isWholeKesAmount(providerAmount)"));
  assert(source.includes('code: "WHOLE_KES_REQUIRED"'));
  assertEquals(source.includes("amount: Math.round(amount)"), false); // justified: quoted forbidden production spelling asserted absent.
  assertEquals(source.includes("Amount: Math.round(amount)"), false); // justified: quoted forbidden production spelling asserted absent.
  assert(
    source.includes("amount: outstandingAmount,") &&
      source.includes("Amount: providerAmount,"),
  );
});
