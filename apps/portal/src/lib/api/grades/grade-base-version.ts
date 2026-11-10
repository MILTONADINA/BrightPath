/**
 * Grade write base versions (BP-GRADE-DRAFT-001, CTO answer 1).
 *
 * The backend refuses a write to an existing grade that does not name the
 * updated_at the editor last read, with 409 GRADE.STALE_BASE_VERSION, and writes
 * nothing. Portal write paths use this to tell that refusal apart from other
 * failures: the cached rows are refetched and the user is told, never silently
 * overwritten.
 */

import axios from 'axios';

export const STALE_GRADE_BASE_VERSION_CODE = 'GRADE.STALE_BASE_VERSION';

export const STALE_GRADE_WRITE_MESSAGE =
  'These grades changed since you opened them, so nothing was saved. The latest values have been reloaded; review them and enter your changes again.';

function codeOf(value: unknown): unknown {
  if (typeof value !== 'object' || value === null) return undefined;
  const direct = (value as { code?: unknown }).code;
  if (direct !== undefined) return direct;
  const envelope = (value as { error?: unknown }).error;
  if (typeof envelope === 'object' && envelope !== null) {
    return (envelope as { code?: unknown }).code;
  }
  return undefined;
}

/** True when the backend refused a grade write as stale against its base version. */
export function isStaleGradeBaseVersion(error: unknown): boolean {
  // Chunked writes (writeGradeRowsInChunks) wrap the transport error in a batch
  // error that keeps it on `cause`; a stale refusal there is still a stale refusal.
  const cause =
    typeof error === 'object' && error !== null && 'cause' in error ? error.cause : undefined;
  return isStaleHttpError(error) || isStaleHttpError(cause);
}

function isStaleHttpError(error: unknown): boolean {
  if (!axios.isAxiosError(error) || error.response?.status !== 409) return false;
  return codeOf(error.response.data) === STALE_GRADE_BASE_VERSION_CODE;
}
