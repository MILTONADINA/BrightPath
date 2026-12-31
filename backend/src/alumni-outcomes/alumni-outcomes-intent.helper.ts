import { ConflictException } from '@nestjs/common';
import { createHash } from 'node:crypto';

/**
 * One `intent_id` per submission, activation, chapter, cohort or wire attempt
 * (BP-GLOBAL-AC-004). The request digest binds the intent to its semantic
 * payload: the same intent with a different payload is refused with the code
 * the shared IdempotencyInterceptor uses, never silently re-applied.
 */
export function requestDigest(payload: unknown): string {
  return createHash('sha256').update(stableStringify(payload)).digest('hex');
}

export function stableStringify(value: unknown): string {
  // A Date has no own enumerable keys, so it is encoded as JSON encodes it.
  if (value === null || typeof value !== 'object' || value instanceof Date) {
    return JSON.stringify(value ?? null);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => stableStringify(v)).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries
    .map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`)
    .join(',')}}`;
}

/** Replay guard: returns true for a faithful replay, throws on reuse. */
export function assertFaithfulReplay(
  stored: { request_digest: string } | null,
  digest: string,
): boolean {
  if (!stored) return false;
  if (stored.request_digest !== digest) {
    throw new ConflictException({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      message: 'This intent was already used for a different request.',
    });
  }
  return true;
}

/** Prisma unique violation (a concurrent insert of the same intent). */
export function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 'P2002'
  );
}
