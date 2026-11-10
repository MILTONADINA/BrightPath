import { createHash } from 'node:crypto';
import { ConflictException } from '@nestjs/common';

/**
 * Intent and request-digest helpers shared by the feature-24 versioned academic
 * writes (FR-003). A mutation carries a client `intent_id`; the first outcome is
 * stored with the digest of its semantic request, so a replay with the same
 * intent and the same request returns that outcome, while the same intent with a
 * different request is refused rather than silently applied twice.
 */

function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const entries = Object.keys(value as Record<string, unknown>)
      .sort()
      .filter((key) => (value as Record<string, unknown>)[key] !== undefined)
      .map(
        (key) =>
          `${JSON.stringify(key)}:${stableJson((value as Record<string, unknown>)[key])}`,
      );
    return `{${entries.join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

/** SHA-256 of the canonical JSON of the semantic request (key order independent). */
export function academicRequestDigest(
  payload: Record<string, unknown>,
): string {
  return createHash('sha256').update(stableJson(payload)).digest('hex');
}

export interface IntentReplayRow {
  /** Nullable where the table allows legacy rows without an intent (subjects). */
  request_digest: string | null;
}

/**
 * ZERO_OR_ONE decision for an intent that may already have an outcome. Returns
 * the stored row to replay, or `null` when the intent is new. A stored intent
 * with a different digest is a conflict and never a second effect.
 */
export function decideIntentReplay<T extends IntentReplayRow>(
  existing: T | null,
  digest: string,
): T | null {
  if (!existing) return null;
  if (existing.request_digest !== digest) {
    throw new ConflictException(
      'This intent was already used for another request',
    );
  }
  return existing;
}

/** Prisma unique-constraint violation (a concurrent writer won the race). */
export function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

/** Writes that lose a unique-key race surface as 409 rather than 500. */
export async function mapUniqueViolation<T>(
  work: Promise<T>,
  message: string,
): Promise<T> {
  try {
    return await work;
  } catch (error) {
    if (isUniqueViolation(error)) throw new ConflictException(message);
    throw error;
  }
}

/** Calendar date as stored (`@db.Date`) -> `YYYY-MM-DD`. */
export function toIsoDateString(value: Date): string {
  return value.toISOString().slice(0, 10);
}
