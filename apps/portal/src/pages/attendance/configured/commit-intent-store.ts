/**
 * The stable commit intent for one configured session (FR-006). The intent is
 * created once, before the first commit attempt, and reused for every retry
 * (lost response, timeout, conflict reload) until the server confirms the
 * commit. It lives in sessionStorage so a page reload in the same tab keeps it;
 * no learner marks or other personal data are stored, only the intent UUID.
 */
import { newIntentId } from '@/lib/api/attendance-configured';

const PREFIX = 'bp.attendance.commit-intent.';

function storage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

/** The intent for this session, creating and remembering one if none exists. */
export function commitIntentFor(sessionId: string): string {
  const store = storage();
  const existing = store?.getItem(PREFIX + sessionId);
  if (existing) return existing;
  const intent = newIntentId();
  store?.setItem(PREFIX + sessionId, intent);
  return intent;
}

/** Forget the intent once the server has confirmed the commit. */
export function clearCommitIntent(sessionId: string): void {
  storage()?.removeItem(PREFIX + sessionId);
}
