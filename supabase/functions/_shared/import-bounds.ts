// Numeric domain bounds for bulk-imported grades and fees. These MUST match the
// online NestJS REST path, which validates the same values via class-validator:
//
//   - Grade score: @Min(0) @Max(1000)  (backend/src/grades/dto/grades-misc.dto.ts
//     GradeEntryDto.score) — 0 is the floor (no negatives), 1000 is the generous
//     absolute ceiling. The per-assessment ceiling (score <= max_marks) is a
//     separate online-only check; the absolute ceiling is what the edge path can
//     mirror with no extra lookup.
//
//   - Fee amount: @Min(0.01) @Max(10_000_000)  (the MONEY_MAX used across
//     backend/src/financial/financial.controller.ts, owner/overage-invoice.dto.ts,
//     transport.dto.ts) — strictly positive (a zero/negative fee is meaningless)
//     and capped at 10,000,000 major units, with at most 2 decimal places.
//
// Edge functions run on Deno and cannot import from backend/, so these constants
// are replicated here. This module is dependency-free so it does not break the
// edge bundle. Keep it in sync with the DTOs above.
//
// NOT CURRENTLY WIRED (verified 2026-07-26). The sentence that used to sit here
// — that bulk-import-execute is "the ONLY backstop against domain-impossible
// numbers reaching the database on the import path" — is false: that function
// rejects grade and fee imports outright before reading any row
// (bulk-import-execute/index.ts, `if (type === "grades" || type === "fees")`
// -> 400), and a repo-wide search finds no other caller of validateGradeScore
// or validateFeeAmount. These bounds are therefore DORMANT, kept ready for the
// grades/fees import path when it lands. Do not read this module as evidence
// that grade or fee imports are currently validated — they cannot happen.

/**
 * Strict numeric coercion for imported cells.
 *
 * `Number()` alone is NOT a validity check: `Number(null)`, `Number("")`,
 * `Number([])` and `Number(false)` are all **0**, and `Number(true)` and
 * `Number(["1"])` are 1. For a fee that is harmless (0 is below FEE_AMOUNT_MIN
 * and gets rejected anyway), but 0 is a PERFECTLY VALID grade score — so a
 * blank or missing score cell in a bulk import silently recorded a **zero**
 * for that student instead of failing the row, dragging their average down
 * with a mark nobody ever awarded.
 *
 * Only a number, or a string that is entirely a number, is accepted here.
 */
function strictNumber(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim() !== "") return Number(value);
  return NaN;
}

export const GRADE_SCORE_MIN = 0;
export const GRADE_SCORE_MAX = 1000;
export const FEE_AMOUNT_MIN = 0.01;
export const FEE_AMOUNT_MAX = 10_000_000;

/**
 * Coerce a client-supplied grade score and assert it is a finite number within
 * the same [0, 1000] band the online GradeEntryDto enforces. Throws a per-row
 * Error (caught by the import loop and tallied as a failure) on anything out of
 * range or non-numeric. Returns the validated number for insert.
 */
export function validateGradeScore(value: unknown): number {
  // strictNumber, not Number: a blank cell coerces to 0, and 0 is a legal score.
  const n = strictNumber(value);
  if (
    !Number.isFinite(n) ||
    n < GRADE_SCORE_MIN ||
    n > GRADE_SCORE_MAX
  ) {
    throw new Error("score out of range");
  }
  return n;
}

/**
 * Coerce a client-supplied fee amount and assert it is a finite number that is
 * strictly positive, within MONEY_MAX, and has at most 2 decimal places —
 * mirroring the online @Min(0.01)/@Max(10_000_000) money validation. Throws a
 * per-row Error on anything out of range, non-numeric, or with sub-cent
 * precision. Returns the validated number for insert.
 */
export function validateFeeAmount(value: unknown): number {
  // strictNumber for parity with the score path: `true`/`["500"]` coerce to a
  // number in range and would otherwise import as a real fee.
  const n = strictNumber(value);
  if (
    !Number.isFinite(n) ||
    n < FEE_AMOUNT_MIN ||
    n > FEE_AMOUNT_MAX
  ) {
    throw new Error("amount out of range");
  }
  // Reject sub-cent precision (e.g. 10.005): money is at most 2 decimals.
  // Scale to minor units and require the result to be (within float epsilon)
  // an integer — 10.00 -> 1000, 10.5 -> 1050 pass; 10.005 -> 1000.5 fails.
  const minor = n * 100;
  if (Math.abs(minor - Math.round(minor)) > 1e-6) {
    throw new Error("amount has too many decimal places");
  }
  return n;
}
