/**
 * Resumable completion keys for exit custody work items (feature-16 FR-008).
 *
 * Before a completion request is sent, its Idempotency-Key is kept in
 * sessionStorage under the item id. If the request is interrupted (network loss,
 * tab closed), the key survives, the item shows as "Interrupted" and a resume
 * re-sends the same key, so the server records the completion at most once.
 * Only an opaque UUID is stored, never record data. The key is cleared on success.
 */
import { newIntentId } from '../../employmentApi';

const PREFIX = 'bp.employment.exit-item.';

function store(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

export function pendingKey(itemId: string): string | null {
  return store()?.getItem(PREFIX + itemId) ?? null;
}

/** Returns the existing key for a resumed attempt, or records a new one. */
export function beginCompletion(itemId: string): string {
  const existing = pendingKey(itemId);
  if (existing) return existing;
  const key = newIntentId();
  store()?.setItem(PREFIX + itemId, key);
  return key;
}

export function finishCompletion(itemId: string): void {
  store()?.removeItem(PREFIX + itemId);
}
