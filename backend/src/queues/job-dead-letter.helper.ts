/**
 * SCALE-4 (INV-SCALE-003): the dead-letter state. A job whose retry budget
 * (max_attempts, narrowed by its operation policy) is exhausted is stamped
 * `dead_lettered_at` with a closed reason, so an operator can list it apart
 * from permanent non-retryable failures. status stays 'failed'; the
 * job_queue_dead_letter_shape constraint (20261118151000) rejects any other
 * combination.
 */
export type DeadLetterReason =
  'MAX_ATTEMPTS_EXHAUSTED' | 'EFFECT_NOT_APPLIED_EXHAUSTED';

/** Most dead letters one status read lists (API_DESIGN_SPEC page cap is 100). */
export const DEAD_LETTER_LIST_MAX = 100;

/** Columns that move a job into the dead-letter state. */
export function deadLetterData(
  reason: DeadLetterReason,
  now: Date = new Date(),
) {
  return {
    status: 'failed',
    dead_lettered_at: now,
    dead_letter_reason: reason,
  } as const;
}

/** True when this failure exhausted the retry budget (not a permanent refusal). */
export function retryBudgetExhausted(
  attempts: number,
  max: number,
  retryable: boolean,
): boolean {
  return retryable && attempts >= max;
}
