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

export function redactFailedJob<T extends { last_error: string | null }>(
  job: T,
): T {
  return {
    ...job,
    last_error: publicQueueFailureMessage(job.last_error),
  };
}
