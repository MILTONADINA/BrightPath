/**
 * Intent ids for effectful timetable operations (FR-011, SECURITY_SPEC 1.5).
 *
 * One logical operation gets one fresh intent_id. While its outcome is unknown (lost
 * response, timeout, 5xx, 429) every retry of that same logical operation reuses the
 * same intent_id, sent both in the body and as the Idempotency-Key header, so the
 * server replays the first outcome instead of acting twice. A definitive answer
 * (success or a 4xx refusal) settles the intent; the next attempt is a new logical
 * operation with a new id.
 *
 * Held in memory only: no draft data or intent is persisted in browser storage.
 */
import type { TimetableDraftApiError } from './errors';

const pending = new Map<string, string>();

function newIntentId(): string {
  return crypto.randomUUID();
}

/** The intent for a logical operation: the pending one if a retry, else a fresh one. */
export function intentFor(key: string): string {
  const existing = pending.get(key);
  if (existing) return existing;
  const fresh = newIntentId();
  pending.set(key, fresh);
  return fresh;
}

/** Whether an attempt for this logical operation is still unresolved. */
export function hasPendingIntent(key: string): boolean {
  return pending.has(key);
}

/** The operation reached a definitive outcome; forget its intent. */
export function settleIntent(key: string): void {
  pending.delete(key);
}

/** Keep the intent only when the outcome is unknown, so the retry replays it. */
export function settleIntentAfterFailure(key: string, error: TimetableDraftApiError): void {
  if (!error.outcomeUnknown) pending.delete(key);
}

/** Test seam: forget every pending intent. */
export function resetTimetableIntents(): void {
  pending.clear();
}

/** Logical-operation keys. The publish key binds the draft and the validated revision. */
export const intentKeys = {
  create: (periodId: string, name: string) => `timetable.draft.create:${periodId}:${name}`,
  saveChunk: (draftId: string, revision: number, index: number, digest: string) =>
    `timetable.draft.save:${draftId}:${revision}:${index}:${digest}`,
  publish: (draftId: string, revision: number) => `timetable.draft.publish:${draftId}:${revision}`,
};

/**
 * FNV-1a digest of a request body, so a retried save chunk reuses its intent only
 * when the body is byte-identical (a changed body is a new logical operation).
 */
export function bodyDigest(value: unknown): string {
  const text = JSON.stringify(value);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}
