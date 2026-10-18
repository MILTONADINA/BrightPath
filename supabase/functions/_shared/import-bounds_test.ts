// Regression test: the bulk-import-execute edge function runs under the
// service-role key (RLS bypassed) and previously inserted row.score / row.amount
// directly, with ZERO numeric validation — unlike the online REST path, which
// rejects out-of-range values via class-validator (@Min(0)/@Max(1000) on grade
// score; @Min(0.01)/@Max(10_000_000) on money). A management-tier caller could
// therefore import a negative grade, a 99999 score, or a negative/absurd fee.
//
// validateGradeScore / validateFeeAmount mirror those DTO bounds so the edge
// path and the NestJS DTOs cannot drift.
//
// Run: deno test supabase/functions/_shared/import-bounds_test.ts
import {
  assertEquals,
  assertThrows,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  FEE_AMOUNT_MAX,
  GRADE_SCORE_MAX,
  validateFeeAmount,
  validateGradeScore,
} from "./import-bounds.ts";

Deno.test("validateGradeScore accepts in-range scores", () => {
  assertEquals(validateGradeScore(0), 0);
  assertEquals(validateGradeScore(85), 85);
  assertEquals(validateGradeScore(GRADE_SCORE_MAX), GRADE_SCORE_MAX);
  assertEquals(validateGradeScore("72.5"), 72.5); // numeric strings coerce
});

Deno.test("validateGradeScore rejects a negative score", () => {
  assertThrows(() => validateGradeScore(-1), Error, "score out of range");
});

Deno.test("validateGradeScore rejects an absurd score above the ceiling", () => {
  assertThrows(() => validateGradeScore(99999), Error, "score out of range");
  assertThrows(
    () => validateGradeScore(GRADE_SCORE_MAX + 0.01),
    Error,
    "score out of range",
  );
});

Deno.test("validateGradeScore rejects non-numeric / NaN / Infinity", () => {
  assertThrows(() => validateGradeScore("abc"), Error, "score out of range");
  assertThrows(() => validateGradeScore(null), Error, "score out of range");
  assertThrows(() => validateGradeScore(undefined), Error, "score out of range");
  assertThrows(() => validateGradeScore(Infinity), Error, "score out of range");
});

Deno.test("validateFeeAmount accepts in-range positive amounts", () => {
  assertEquals(validateFeeAmount("0.01"), "0.01");
  assertEquals(validateFeeAmount("1500"), "1500.00");
  assertEquals(validateFeeAmount("1500.5"), "1500.50");
  assertEquals(validateFeeAmount("250.00"), "250.00");
  assertEquals(validateFeeAmount(String(FEE_AMOUNT_MAX)), "10000000.00");
});

Deno.test("validateFeeAmount rejects zero and negative amounts", () => {
  assertThrows(() => validateFeeAmount("0"), Error, "amount out of range");
  assertThrows(() => validateFeeAmount("-50"), Error, "amount out of range");
});

Deno.test("validateFeeAmount rejects amounts above MONEY_MAX", () => {
  assertThrows(
    () => validateFeeAmount(String(FEE_AMOUNT_MAX + 1)),
    Error,
    "amount out of range",
  );
});

Deno.test("validateFeeAmount rejects sub-cent precision", () => {
  assertThrows(
    () => validateFeeAmount("10.005"),
    Error,
    "amount has too many decimal places",
  );
});

Deno.test("validateFeeAmount rejects non-numeric / NaN / Infinity", () => {
  assertThrows(() => validateFeeAmount("abc"), Error, "amount out of range");
  assertThrows(() => validateFeeAmount(0.01), Error, "amount out of range");
  assertThrows(() => validateFeeAmount(null), Error, "amount out of range");
  assertThrows(() => validateFeeAmount(Infinity), Error, "amount out of range");
});
