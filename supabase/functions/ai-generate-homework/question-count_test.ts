// Regression test: ai-generate-homework MUST reject an unbounded questionCount.
// Before the fix, questionCount was destructured with only a default of 5 and
// never validated, so an authenticated tenant user could POST
// {questionCount: 1e8}, building a multi-million-element array and a giant
// response that exhausts the edge function's memory/CPU.
//
// Run: deno test supabase/functions/ai-generate-homework/question-count_test.ts
import {
  assert,
  assertEquals,
  assertFalse,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  isValidQuestionCount,
  MAX_QUESTION_COUNT,
  MIN_QUESTION_COUNT,
} from "./question-count.ts";

Deno.test("the default of 5 is accepted", () => {
  assert(isValidQuestionCount(5));
});

Deno.test("the boundary values are accepted", () => {
  assert(isValidQuestionCount(MIN_QUESTION_COUNT));
  assert(isValidQuestionCount(MAX_QUESTION_COUNT));
});

Deno.test("the DoS payload (1e8) is rejected", () => {
  assertFalse(isValidQuestionCount(100_000_000));
});

Deno.test("just past the upper bound is rejected", () => {
  assertFalse(isValidQuestionCount(MAX_QUESTION_COUNT + 1));
});

Deno.test("below the lower bound is rejected", () => {
  assertFalse(isValidQuestionCount(0));
  assertFalse(isValidQuestionCount(-1));
});

Deno.test("non-integer and non-numeric values are rejected", () => {
  assertFalse(isValidQuestionCount(5.5));
  assertFalse(isValidQuestionCount("abc"));
  assertFalse(isValidQuestionCount(NaN));
  assertFalse(isValidQuestionCount(Infinity));
});

Deno.test("the bounds are sane (min < max, max well below a DoS magnitude)", () => {
  assert(MIN_QUESTION_COUNT >= 1);
  assert(MAX_QUESTION_COUNT > MIN_QUESTION_COUNT);
  assertEquals(MAX_QUESTION_COUNT, 50);
});
