import { Prisma } from '@prisma/client';

/** Feature label and the applied migration the configured-session layer depends on. */
export const ATTENDANCE_CONFIGURED_FEATURE = 'Attendance configured sessions';
export const ATTENDANCE_CONFIGURED_SESSIONS_MIGRATION =
  '20261110120000_attendance_configured_sessions.sql';

/** Postgres unique_violation surfaced by Prisma as P2002. */
export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/**
 * Deterministic JSON with object keys sorted at every depth. Postgres jsonb does
 * not preserve key order, so a replay must compare canonical forms, never raw text.
 */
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
