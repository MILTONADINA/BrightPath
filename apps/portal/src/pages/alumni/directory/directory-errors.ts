// Feature 45 directory error discrimination. Clients discriminate by the
// registered `code` (features/README.md item 3), never by HTTP status, and
// never render raw server text.

import { AlumniDirectoryShapeError } from '@/lib/api/alumni-directory';

export type DirectoryErrorKind =
  /** Capability absent or the release does not admit the operation. */
  | 'denied'
  /** Lookup: hidden, unpublished, out of scope or absent (one answer). */
  | 'not-found'
  /** Differencing budget exhausted (US-45.3). */
  | 'budget'
  /** No HTTP answer at all. */
  | 'network'
  /** 2xx body that does not match the DTO. */
  | 'indeterminate'
  | 'unknown';

export interface DirectoryError {
  kind: DirectoryErrorKind;
  code: string | null;
}

// Codes registered in backend/src/common/errors/error-codes.ts, plus the
// current ReleaseAdmissionGuard code and its decided target spelling (O-53-4).
const CODE_KIND: Record<string, DirectoryErrorKind> = {
  'RELEASE.OPERATION.DISABLED': 'denied',
  'RELEASE.AUTHORITY.UNAVAILABLE': 'denied',
  RELEASE_AUTHORITY_UNAVAILABLE: 'denied',
  'ALUMNI.CAPABILITY.NOT_GRANTED': 'denied',
  'ALUMNI.DIRECTORY.NOT_FOUND': 'not-found',
  'ALUMNI.DIRECTORY.BUDGET_EXHAUSTED': 'budget',
};

function readCode(data: unknown): string | null {
  if (typeof data !== 'object' || data === null) return null;
  const envelope = (data as { error?: unknown }).error;
  if (typeof envelope === 'object' && envelope !== null) {
    const nested = (envelope as { code?: unknown }).code;
    if (typeof nested === 'string') return nested;
  }
  const flat = (data as { code?: unknown }).code;
  return typeof flat === 'string' ? flat : null;
}

function isAbort(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const e = error as { name?: unknown; code?: unknown };
  return e.name === 'CanceledError' || e.name === 'AbortError' || e.code === 'ERR_CANCELED';
}

/** True when the request was cancelled by the screen itself (not an error). */
export function isDirectoryAbort(error: unknown): boolean {
  return isAbort(error);
}

/** Classify an axios-style error by registered code only. */
export function classifyDirectoryError(error: unknown): DirectoryError {
  if (error instanceof AlumniDirectoryShapeError) return { kind: 'indeterminate', code: null };
  const response =
    typeof error === 'object' && error !== null
      ? (error as { response?: { data?: unknown } }).response
      : undefined;
  if (!response) return { kind: 'network', code: null };
  const code = readCode(response.data);
  if (code && CODE_KIND[code]) return { kind: CODE_KIND[code], code };
  return { kind: 'unknown', code };
}

/** Plain-language text per kind. Status is always conveyed as text. */
export const DIRECTORY_ERROR_TEXT: Record<DirectoryErrorKind, string> = {
  denied: 'The alumni directory is not available to you.',
  'not-found': 'This profile is not available to you.',
  budget:
    'You have run many different searches today. To protect alumni privacy, more searches are paused. Try again tomorrow.',
  network:
    'We could not reach BrightPath, so no results are shown. Check your connection and try again.',
  indeterminate:
    'We could not confirm these results against the privacy settings, so nothing is shown. Try again.',
  unknown: 'Something went wrong and the directory could not load. Try again later.',
};
