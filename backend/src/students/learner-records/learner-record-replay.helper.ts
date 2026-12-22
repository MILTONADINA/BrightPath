import { createHash } from 'node:crypto';
import { LearnerRecordRefusal } from './learner-record.refusal';

/** Stable digest of a request: the key order of the caller does not matter. */
export function requestDigest(request: object): string {
  const canonical = JSON.stringify(request, (_key, value: unknown) =>
    value !== null && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(
          Object.entries(value).sort(([a], [b]) => a.localeCompare(b)),
        )
      : value,
  );
  return createHash('sha256').update(canonical).digest('hex');
}

/** FR-017: a used intent answers again only for the very same request. */
export function replayOrConflict<T extends { intent_digest: string }>(
  stored: T,
  digest: string,
): T {
  if (stored.intent_digest === digest) return stored;
  throw new LearnerRecordRefusal('LEARNER_RECORD.INTENT.CONFLICT');
}
