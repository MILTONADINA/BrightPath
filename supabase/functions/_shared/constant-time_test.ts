// Tests for the shared constant-time string compare used by the payment
// webhook (mpesa/airtel/mtn) shared-secret checks.
//
// Run: deno test supabase/functions/_shared/constant-time_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { timingSafeEqual } from "./constant-time.ts";

Deno.test("equal strings compare true", () => {
  assert(timingSafeEqual("super-secret-token", "super-secret-token"));
  assert(timingSafeEqual("", ""));
});

Deno.test("different strings of equal length compare false", () => {
  assertEquals(timingSafeEqual("secret-aaa", "secret-bbb"), false);
});

Deno.test("a leading-byte match does not return true (no early exit)", () => {
  // A forged value sharing a long common prefix must still fail.
  assertEquals(timingSafeEqual("secretXXXXXX", "secretYYYYYY"), false);
});

Deno.test("length mismatch compares false (prefix of the real secret)", () => {
  assertEquals(timingSafeEqual("secret", "secret-extra"), false);
  assertEquals(timingSafeEqual("secret-extra", "secret"), false);
});

Deno.test("empty presented value never matches a non-empty secret", () => {
  assertEquals(timingSafeEqual("", "the-real-secret"), false);
});
