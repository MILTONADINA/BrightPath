import { Prisma } from '@prisma/client';
import { createHash } from 'crypto';

/** Feature label and the migration every feature-08 table depends on. */
export const COHORT_PROFILES_FEATURE = 'Cohort profile evidence';
export const COHORT_PROFILES_MIGRATION =
  '20261110182846_08_cohort_profiles.sql';

/** Postgres unique_violation surfaced by Prisma as P2002. */
export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/** Deterministic JSON with object keys sorted at every depth. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortKeys(value));
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      out[key] = sortKeys((value as Record<string, unknown>)[key]);
    }
    return out;
  }
  return value;
}

/**
 * Semantic digest of a mutation request, excluding the intent id itself, so a
 * replay with the same intent but a different body is refused
 * (IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST semantics on the body intent).
 */
export function requestDigest(
  operation: string,
  body: Record<string, unknown>,
): string {
  const { intent_id: _intent, ...rest } = body;
  void _intent;
  return createHash('sha256')
    .update(`${operation}\n${canonicalJson(rest)}`, 'utf8')
    .digest('hex');
}
