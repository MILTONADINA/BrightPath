import {
  assert,
  assertEquals,
  assertFalse,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  isWholeUnitProviderAmount,
  wholeUnitAmountRejection,
} from "./provider-whole-unit-amount.ts";

Deno.test("INV-MONEY-004: a fractional provider amount is rejected, never rounded", () => {
  assert(isWholeUnitProviderAmount(100));
  assertFalse(isWholeUnitProviderAmount(100.49));
  assertFalse(isWholeUnitProviderAmount(100.5));
  assertFalse(isWholeUnitProviderAmount(0));
  assertFalse(isWholeUnitProviderAmount(-100));
  assertFalse(isWholeUnitProviderAmount(Number.NaN));
  assertFalse(isWholeUnitProviderAmount(Number.POSITIVE_INFINITY));
  assertFalse(isWholeUnitProviderAmount(Number.MAX_SAFE_INTEGER + 2));
});

Deno.test("INV-MONEY-004: the rejection body names the provider's settlement unit", () => {
  assertEquals(wholeUnitAmountRejection(100, "KES", "Airtel Money"), null);
  assertEquals(wholeUnitAmountRejection(100.49, "kes", "Airtel Money"), {
    error:
      "Airtel Money requires a whole-KES outstanding balance; use card/Stripe for this invoice.",
    code: "WHOLE_KES_REQUIRED",
  });
  assertEquals(wholeUnitAmountRejection(100.5, "UGX", "MTN Mobile Money"), {
    error:
      "MTN Mobile Money requires a whole-UGX outstanding balance; use card/Stripe for this invoice.",
    code: "WHOLE_UGX_REQUIRED",
  });
});

/**
 * INV-VERIFY-013 — the class, not the instance. initiate-mpesa-payment grew a
 * whole-unit guard in an earlier round while initiate-airtel-payment and
 * initiate-mtn-payment kept rounding the ledger for another eleven rounds.
 * Enumerate EVERY provider initiator from disk so a newly added one cannot ship
 * without the guard.
 */
async function initiatorSources(): Promise<Array<[string, string]>> {
  const functionsDir = new URL("../", import.meta.url);
  const sources: Array<[string, string]> = [];
  for await (const entry of Deno.readDir(functionsDir)) {
    if (!entry.isDirectory || !entry.name.startsWith("initiate-")) continue;
    const indexPath = new URL(`../${entry.name}/index.ts`, import.meta.url);
    try {
      sources.push([entry.name, await Deno.readTextFile(indexPath)]);
    } catch {
      // A provider directory without an index.ts has no dispatch path.
    }
  }
  sources.sort(([a], [b]) => a.localeCompare(b));
  return sources;
}

Deno.test("INV-MONEY-004: no provider initiator rounds the ledger amount", async () => {
  const sources = await initiatorSources();
  assert(sources.length >= 3, "expected the mpesa/airtel/mtn initiators");
  for (const [name, source] of sources) {
    assertEquals(
      source.includes("Math.round(amount)"), // justified: quoted forbidden production spelling asserted absent; no money conversion occurs.
      false,
      `${name} rounds the outstanding balance before charging it`,
    );
    assertEquals(
      source.includes("Math.round(Number(invoice.total_amount))"), // justified: quoted forbidden production spelling asserted absent; no money conversion occurs.
      false,
      `${name} rounds the invoice face value`,
    );
  }
});

Deno.test("INV-MONEY-004: every reserving initiator guards the amount before reserving", async () => {
  const guarded: string[] = [];
  for (const [name, source] of await initiatorSources()) {
    const reserveAt = source.indexOf("reserveSubscriptionCollection({");
    if (reserveAt < 0) continue; // disabled/no-dispatch function
    const guardAt = Math.max(
      source.indexOf("wholeUnitAmountRejection("),
      source.indexOf("positiveWholeProviderUnits("),
      source.indexOf("isWholeKesAmount(providerAmount)"),
    );
    assert(
      guardAt >= 0,
      `${name} reserves a collection without a whole-unit amount guard`,
    );
    assert(
      guardAt < reserveAt,
      `${name} guards the amount only after reserving it`,
    );
    guarded.push(name);
  }
  assertEquals(guarded, [
    "initiate-airtel-payment",
    "initiate-mpesa-payment",
    "initiate-mtn-payment",
  ]);
});
