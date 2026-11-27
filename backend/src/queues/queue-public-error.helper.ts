/**
 * Queue failures may contain raw Prisma, storage, or provider messages. Those
 * strings are useful to operators in protected logs, but must never cross an
 * API response boundary.
 */
export const PUBLIC_QUEUE_FAILURE_MESSAGE = 'Job processing failed';

export function publicQueueFailureMessage(
  persistedError: string | null | undefined,
): string | null {
  return persistedError ? PUBLIC_QUEUE_FAILURE_MESSAGE : null;
}

/**
 * Codes the job layer itself writes into `last_error` (feature 95). Only these
 * cross the API boundary verbatim; anything else (raw Prisma/provider text)
 * collapses to the generic execution-failure code.
 */
const REGISTERED_JOB_ERROR_CODES = new Set([
  'JOB.LEASE.LOST',
  'JOB.LEASE.EXPIRED',
  'JOB.GATE.BLOCKED',
  'JOB.EFFECT.INDETERMINATE',
  'JOB.EFFECT.NOT_APPLIED',
  'SCHEDULE.DISABLED',
]);
export const GENERIC_JOB_ERROR_CODE = 'JOB.EXECUTION.FAILED';

export function publicQueueErrorCode(
  persistedError: string | null | undefined,
): string | null {
  if (!persistedError) return null;
  return REGISTERED_JOB_ERROR_CODES.has(persistedError)
    ? persistedError
    : GENERIC_JOB_ERROR_CODE;
}

export function redactFailedJob<T extends { last_error: string | null }>(
  job: T,
): T & { error_code: string | null } {
  return {
    ...job,
    last_error: publicQueueFailureMessage(job.last_error),
    error_code: publicQueueErrorCode(job.last_error),
  };
}
