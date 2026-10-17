import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  canonicalDecimalMoney,
  decimalMinorUnits,
  decimalMoneyFromMinorUnits,
  positiveWholeProviderUnits,
  providerInteger,
  signedDecimalMoney,
  subtractDecimalMoney,
  sumDecimalMoney,
} from "./exact-money.ts";

Deno.test("Decimal transport values stay strings and reject IEEE inputs", () => {
  assertEquals(canonicalDecimalMoney("90071992547409.91"), "90071992547409.91");
  assertEquals(canonicalDecimalMoney("0.1"), "0.10");
  assertEquals(canonicalDecimalMoney(0.1 + 0.2), null);
  assertEquals(canonicalDecimalMoney("1.001"), null);
  assertEquals(canonicalDecimalMoney("1e3"), null);
});

Deno.test("exact Decimal sums and differences preserve cents beyond IEEE range", () => {
  assertEquals(
    subtractDecimalMoney("900719925474099.91", ["0.10", "0.20"]),
    "900719925474099.61",
  );
  assertEquals(
    sumDecimalMoney(["900719925474099.91", "0.09"]),
    "900719925474100.00",
  );
  assertEquals(subtractDecimalMoney("10.00", ["bad"]), null);
});

Deno.test("minor-unit conversion is signed, canonical, and reversible", () => {
  assertEquals(decimalMinorUnits("-12.34"), -1234n);
  assertEquals(decimalMoneyFromMinorUnits(-1234n), "-12.34");
  assertEquals(signedDecimalMoney("12.34", -1), "-12.34");
  assertEquals(signedDecimalMoney("0.00", 1), null);
});

Deno.test("provider numbers are admitted only through safe integer guards", () => {
  assertEquals(providerInteger(123), 123);
  assertEquals(providerInteger(123.5), null);
  assertEquals(providerInteger(Number.MAX_SAFE_INTEGER + 1), null);
  assertEquals(positiveWholeProviderUnits("481.00"), 481);
  assertEquals(positiveWholeProviderUnits("480.50"), null);
  assertEquals(positiveWholeProviderUnits("0.00"), null);
  assertEquals(
    positiveWholeProviderUnits("9007199254740991.00"),
    Number.MAX_SAFE_INTEGER,
  );
  assertEquals(
    positiveWholeProviderUnits("9007199254740992.00"),
    null,
  );
});
