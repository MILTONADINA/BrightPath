// Anti-automation accounting for send-verification-email (F1231).
//
// THE BUG: the function's "per-recipient rate limit" counted rows in
// `email_otps` — rows that only `send-email-otp` ever creates. This endpoint
// inserted, updated and reserved NOTHING, so its own invocations never moved the
// number it gated on. Consequences for an anon-key caller (the anon key is
// shipped in every browser bundle and Flutter binary, as the file header itself
// notes):
//   * a recipient with fewer than five recent issuances could be guessed at
//     without limit — the 404-vs-200 answer is an oracle that reveals the live
//     6-digit code in at most 900k tries, entirely bypassing verify-email-otp's
//     ten-attempt guard, after which one submission consumes it for verified:true;
//   * a caller holding a genuine code could replay the valid request forever,
//     spamming the recipient and burning BrightPath's Resend quota, because the
//     successful send also recorded nothing.
//
// THE FIX: every invocation must consume a DURABLE slot for that recipient
// before the OTP lookup happens, exactly like verify-email-otp reserves each
// real guess. `login_attempts` is that durable ledger (service_role bypasses its
// deny-all client insert policy, and verify-email-otp already writes there), and
// `reserveRateLimitedAction` charges an atomic database counter before the
// attempt insert, so concurrent or delayed workers cannot share one stale count.
//
// The window budget counts BOTH ledgers: issuances (email_otps, created by
// send-email-otp — each of which also emails the recipient) and this endpoint's
// attempts. So the documented "max verification emails per recipient per window"
// still holds, and now every guess and every resend is charged to it.
//
// Every helper here fails CLOSED: an unavailable count, a reservation that
// persisted no row, or a failed OTP lookup throws instead of degrading into
// "0 recent sends" / "no matching code", so an outage can never be answered with
// a legitimate-looking 404 or an unmetered send.

import {
  type IdentifierRateLimitStore,
  type RateLimitReservation,
  reserveRateLimitedAction,
} from "../_shared/identifier-rate-limit.ts";

/** Sliding window for the per-recipient verification-email budget. */
export const RESEND_WINDOW_MS = 15 * 60 * 1000;
/** Max verification emails AND resend attempts per recipient per window. */
export const RESEND_MAX_PER_WINDOW = 5;
/** `login_attempts.failure_reason` tag identifying this endpoint's slots. */
export const RESEND_ATTEMPT_REASON = "verification_email_resend";
/** Identifier-lock namespace serialising count+reserve for one recipient. */
export const RESEND_LOCK_NAMESPACE = "verification-email-resend";

export type VerificationResendIntegrityCode =
  | "rate_limit_unavailable"
  | "attempt_reservation_failed"
  | "otp_lookup_unavailable";

export interface SupabaseErrorLike {
  message?: string;
}

export class VerificationResendIntegrityError extends Error {
  constructor(
    readonly code: VerificationResendIntegrityCode,
    message: string,
  ) {
    super(message);
    this.name = "VerificationResendIntegrityError";
  }
}

/** Start of the rate-limit window as an ISO timestamp. */
export function resendWindowStartIso(now: number = Date.now()): string {
  return new Date(now - RESEND_WINDOW_MS).toISOString();
}

/**
 * A head-count read that must produce a real number.
 *
 * supabase-js resolves with `{ error }` and never throws, and `count` is null
 * whenever the count could not be computed — treating either as 0 would reopen
 * the unlimited-guess hole during a database incident.
 */
export function requireExactCount(
  result: { count: number | null; error: SupabaseErrorLike | null },
  what: string,
): number {
  if (
    result.error || result.count === null || !Number.isInteger(result.count)
  ) {
    throw new VerificationResendIntegrityError(
      "rate_limit_unavailable",
      result.error?.message ?? `${what} count was unavailable`,
    );
  }
  return result.count;
}

/** The reserved slot must be a persisted row, not an unchecked insert. */
export function requireReservedAttempt(
  result: { data: { id?: string } | null; error: SupabaseErrorLike | null },
): string {
  if (result.error || !result.data?.id) {
    throw new VerificationResendIntegrityError(
      "attempt_reservation_failed",
      result.error?.message ??
        "verification resend attempt insert returned no row",
    );
  }
  return result.data.id;
}

/**
 * Distinguish "no genuine unexpired code for this recipient" (a legitimate 404)
 * from "the lookup failed" (an outage that must NOT answer 404).
 */
export function requireOtpLookup<T extends { id?: string }>(
  result: { data: T | null; error: SupabaseErrorLike | null },
): T | null {
  if (result.error) {
    throw new VerificationResendIntegrityError(
      "otp_lookup_unavailable",
      result.error.message ?? "verification code lookup failed",
    );
  }
  return result.data;
}

export interface VerificationResendSlotOptions {
  store: IdentifierRateLimitStore;
  /** Lower-cased recipient address — the rate-limit identifier. */
  email: string;
  /** Recent issuances + attempts already charged to this recipient. */
  countRecent: () => Promise<number>;
  /** Persist this invocation's slot; resolves to its row id. */
  reserveAttempt: () => Promise<string>;
  limit?: number;
  nowMs?: number;
}

/**
 * Atomically charge this invocation to the recipient's window budget.
 *
 * `allowed: false` means refuse with 429. The current implementation returns
 * `reason: "limit"`; callers also fail closed on the legacy-compatible `busy`
 * member of the shared result type.
 */
export function reserveVerificationResendSlot(
  options: VerificationResendSlotOptions,
): Promise<RateLimitReservation<string>> {
  return reserveRateLimitedAction({
    store: options.store,
    namespace: RESEND_LOCK_NAMESPACE,
    identifier: options.email,
    limit: options.limit ?? RESEND_MAX_PER_WINDOW,
    count: options.countRecent,
    reserve: options.reserveAttempt,
    windowMs: RESEND_WINDOW_MS,
    nowMs: options.nowMs,
  });
}
