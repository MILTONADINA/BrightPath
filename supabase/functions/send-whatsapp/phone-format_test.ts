// Regression test: send-whatsapp hardcoded Kenya (+254) when normalizing
// recipients — `0803…` (Nigeria) became `254803…` and an ALREADY-E.164
// `+27821234567` (South Africa) became `25427821234567`. Every non-Kenyan
// tenant's messages were misrouted or mangled while communication_logs still
// recorded a send. The fix derives the calling code from tenants.country_code
// and never rewrites a number that already carries one.
//
// Run: deno test --no-lock --no-check --allow-all supabase/functions/send-whatsapp/phone-format_test.ts
import {
  assertEquals,
  assertStrictEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import { callingCodeFor, formatPhoneNumber } from "./phone-format.ts";

Deno.test("callingCodeFor maps ISO-2 tenant countries to their calling code", () => {
  assertEquals(callingCodeFor("NG"), "234");
  assertEquals(callingCodeFor("za"), "27");
  assertEquals(callingCodeFor("KE"), "254");
  // Unknown / missing country => no code, caller must skip rather than guess.
  assertStrictEquals(callingCodeFor("ZZ"), null);
  assertStrictEquals(callingCodeFor(null), null);
  assertStrictEquals(callingCodeFor(undefined), null);
});

Deno.test("a Nigerian local number uses Nigeria's code, not Kenya's", () => {
  // Pre-fix: "2548031234567" — a Kenyan number range.
  assertEquals(formatPhoneNumber("08031234567", callingCodeFor("NG")), "2348031234567");
});

Deno.test("an already-E.164 number is never given a second country code", () => {
  // Pre-fix: "+27821234567" -> "25427821234567" (14 digits, undeliverable).
  assertEquals(formatPhoneNumber("+27 82 123 4567", callingCodeFor("KE")), "27821234567");
  // The 00 international access prefix is the same case.
  assertEquals(formatPhoneNumber("0027821234567", callingCodeFor("KE")), "27821234567");
});

Deno.test("a bare national number gets the tenant's code", () => {
  assertEquals(formatPhoneNumber("712345678", callingCodeFor("KE")), "254712345678");
  assertEquals(formatPhoneNumber("0712 345 678", callingCodeFor("KE")), "254712345678");
});

Deno.test("a number already carrying the tenant's code is left alone", () => {
  assertEquals(formatPhoneNumber("254712345678", callingCodeFor("KE")), "254712345678");
  assertEquals(formatPhoneNumber("2348031234567", callingCodeFor("NG")), "2348031234567");
});

Deno.test("an unresolvable recipient returns null so the caller skips it", () => {
  // No tenant country configured and no explicit code on the number.
  assertStrictEquals(formatPhoneNumber("0712345678", null), null);
  assertStrictEquals(formatPhoneNumber("712345678", null), null);
  // Junk / out-of-range lengths are not dispatched either.
  assertStrictEquals(formatPhoneNumber("", callingCodeFor("KE")), null);
  assertStrictEquals(formatPhoneNumber("12", callingCodeFor("KE")), null);
  assertStrictEquals(
    formatPhoneNumber("+1234567890123456789", callingCodeFor("KE")),
    null,
  );
});
