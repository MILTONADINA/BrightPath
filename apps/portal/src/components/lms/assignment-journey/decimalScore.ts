/**
 * Exact decimal mark validation for the grader form (FR-009). Scores travel as decimal
 * strings and are compared in integer hundredths, never as floats. The backend remains
 * authoritative and re-checks the bound against the attempt's assignment version.
 */
export const SCORE_PATTERN = /^\d{1,4}(\.\d{1,2})?$/;

/** "17.5" -> 1750n; returns null for anything that is not a non-negative 2-place decimal. */
export function toHundredths(value: string): bigint | null {
  const trimmed = value.trim();
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return null;
  const [whole, fraction = ''] = trimmed.split('.');
  if (fraction.length > 2) return null;
  return BigInt(whole) * 100n + BigInt((fraction + '00').slice(0, 2));
}

export type ScoreCheck =
  | { ok: true; score: string }
  | { ok: false; message: string };

/**
 * Validates a typed mark against the maximum. A missing maximum blocks entry: the client
 * never assumes a default scale (the backend refuses a version without a positive maximum).
 */
export function checkScore(raw: string, maxScore: string | number | null | undefined): ScoreCheck {
  const value = raw.trim();
  if (!value) return { ok: false, message: 'Enter a mark.' };
  if (!SCORE_PATTERN.test(value)) {
    return { ok: false, message: 'Use a number with at most 2 decimal places, for example 17.5.' };
  }
  if (maxScore === null || maxScore === undefined || maxScore === '') {
    return { ok: false, message: 'This assignment has no maximum mark, so a mark cannot be entered.' };
  }
  const max = toHundredths(String(maxScore));
  const score = toHundredths(value);
  if (max === null || score === null) return { ok: false, message: 'The maximum mark could not be read.' };
  if (score > max) return { ok: false, message: `The mark cannot be more than ${String(maxScore)}.` };
  return { ok: true, score: value };
}
