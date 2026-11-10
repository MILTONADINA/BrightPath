import { Prisma } from '@prisma/client';

/** Feature label and the applied migration the configured-session layer depends on. */
export const ATTENDANCE_CONFIGURED_FEATURE = 'Attendance configured sessions';
export const ATTENDANCE_CONFIGURED_SESSIONS_MIGRATION =
  '20261110120000_attendance_configured_sessions.sql';
/** Introduces sessions.open_intent_id: needed by every session and commit read. */
export const ATTENDANCE_OPEN_INTENT_MIGRATION =
  '20261110122000_attendance_session_open_intent.sql';
/** Introduces policy draft/publish intents and the publish function. */
export const ATTENDANCE_POLICY_INTENTS_MIGRATION =
  '20261110123000_attendance_policy_intents.sql';
/** Introduces attendance_corrections. */
export const ATTENDANCE_CORRECTIONS_MIGRATION =
  '20261110124000_attendance_corrections.sql';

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
