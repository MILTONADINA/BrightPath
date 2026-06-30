/**
 * Bound validation for the homework `questionCount` field.
 *
 * Without an upper bound an authenticated tenant user could POST
 * {questionCount: 1e8}, building a multi-million-element array and a giant
 * response that exhausts the edge function's memory/CPU. Mirrors the backend
 * \@Min(1)/\@Max(50) DTO convention for quantity fields.
 */
export const MIN_QUESTION_COUNT = 1;
export const MAX_QUESTION_COUNT = 50;

/** True when `value` is an integer within [MIN_QUESTION_COUNT, MAX_QUESTION_COUNT]. */
export function isValidQuestionCount(value: unknown): boolean {
  const n = Number(value);
  return Number.isInteger(n) && n >= MIN_QUESTION_COUNT && n <= MAX_QUESTION_COUNT;
}
