/**
 * INV-VERIFY-191: how a portal save turns an HTTP failure into "outcome
 * unknown". No answer (network error, abort, timeout), a 408 or any 5xx says
 * nothing about whether the server applied the write, so the screen must say
 * so and keep the intent id and `Idempotency-Key` for the retry. A coded 4xx
 * other than 408 is a definitive answer and may be shown as a refusal.
 *
 * A coded refusal that a screen recognises by its envelope code (for example a
 * release-admission refusal sent as 503) stays a refusal: screens check their
 * known codes first and call this only for what is left.
 */

interface FailureLike {
  response?: { status?: unknown } | null;
}

/** The HTTP status of a failed request, or null when no answer arrived. */
export function saveFailureStatus(error: unknown): number | null {
  if (typeof error !== 'object' || error === null) return null;
  const status = (error as FailureLike).response?.status;
  return typeof status === 'number' ? status : null;
}

/** No answer, a request timeout or a server fault: the save may have happened. */
export function isOutcomeUnknownStatus(status: number | null): boolean {
  return status === null || status === 408 || status >= 500;
}

/**
 * True when a failed save must be shown as "outcome unknown", keeping its
 * intent: no response at all, or a response whose status is 408 or 5xx.
 */
export function isSaveOutcomeUnknown(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return true;
  const response = (error as FailureLike).response;
  if (!response) return true;
  const status = response.status;
  return typeof status === 'number' && isOutcomeUnknownStatus(status);
}
