/** Screen-state classification of counseling API failures. */

export type CounselingFailure = 'denied' | 'offline' | 'conflict' | 'invalid' | 'error';

export interface ClassifiedCounselingError {
  kind: CounselingFailure;
  /** The backend error code when one was returned, e.g. COUNSELING.LEGAL_HOLD.ACTIVE. */
  code: string | null;
}

/**
 * Maps a failure to a screen state. A 404 or 403 is the denied state: the
 * backend hides existence, and the release profile admits no counseling
 * operation today (404 RELEASE.OPERATION.DISABLED), so deny is the default.
 * Clients discriminate by code, never by message text.
 */
export function classifyCounselingError(error: unknown): ClassifiedCounselingError {
  const response = (error as { response?: { status?: number; data?: { code?: unknown } } })
    ?.response;
  const code = typeof response?.data?.code === 'string' ? response.data.code : null;
  if (!response) {
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    return { kind: offline ? 'offline' : 'error', code };
  }
  const status = response.status ?? 0;
  if (status === 401 || status === 403 || status === 404) return { kind: 'denied', code };
  if (status === 409) return { kind: 'conflict', code };
  if (status === 400 || status === 422) return { kind: 'invalid', code };
  return { kind: 'error', code };
}
