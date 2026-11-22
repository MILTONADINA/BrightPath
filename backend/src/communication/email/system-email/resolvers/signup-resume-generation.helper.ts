/**
 * SIGNUP_RESUME_LINK generation = the explicit resend stamp on the
 * `signup_intents` row.
 *
 * ESE "Durable intent, effect and audit": "A transport retry reuses it; an
 * explicit resend is a new, budgeted issuance generation." No schema exists for
 * a counter on that pre-tenant table, so the resend path writes `updated_at`
 * and the resolver reads it back: a retried request finds the same stamp and
 * replays one effect, while an explicit resend writes a later one and reserves
 * a new generation.
 *
 * The store's generation column is int4, so the stamp is carried as whole epoch
 * seconds. Two explicit resends can land in the same second (the throttle
 * admits 3 per minute), so the resend path never writes a stamp that reuses an
 * earlier generation: it steps at least one second past the previous stamp.
 */

/** `system_email_issuances.generation` is a signed 32-bit integer. */
const MAX_GENERATION = 2147483647;

/** Whole epoch seconds of a resend stamp; throws when it cannot be a generation. */
export function signupResumeGeneration(stampedAt: Date): number {
  if (!(stampedAt instanceof Date))
    throw new Error('SIGNUP_RESUME_STAMP_INVALID');
  const milliseconds = stampedAt.getTime();
  const generation = Math.floor(milliseconds / 1000);
  if (
    !Number.isFinite(milliseconds) ||
    !Number.isInteger(generation) ||
    generation < 0 ||
    generation > MAX_GENERATION
  )
    throw new Error('SIGNUP_RESUME_STAMP_INVALID');
  return generation;
}

/**
 * The stamp one explicit resend writes: never earlier than `now`, and always at
 * least one second past the stamp it replaces so the generation is new.
 */
export function signupResumeResendStamp(previous: unknown, now: Date): Date {
  const prior =
    previous instanceof Date && Number.isFinite(previous.getTime())
      ? previous.getTime()
      : Number.NEGATIVE_INFINITY;
  return new Date(Math.max(now.getTime(), prior + 1000));
}
