import { SetMetadata } from '@nestjs/common';

export const SKIP_IDEMPOTENCY_KEY = 'skipIdempotency';

/**
 * Exempts a route (or a whole controller) from the global IdempotencyInterceptor:
 * its responses are never read from nor written to the shared `idempotency_keys`
 * cache, and a keyed request reserves no row. Use it only where the endpoint
 * provides its own replay safety, or performs no durable effect at all.
 *
 * Current uses:
 * - the paused contact form (a fixed refusal): a retry receives the handler's
 *   own outcome again;
 * - the BFF web-session ceremonies (ADR-005): login, refresh and logout are keyed
 *   by a session cookie the interceptor cannot see (it runs before any principal
 *   is bound), so every caller would share one anonymous namespace and a second
 *   session replaying the same Idempotency-Key would receive the first session's
 *   cached principal and CSRF value. Their replay safety comes from handle
 *   rotation and compare-and-set claims; the exemption is recorded in
 *   docs/architecture/specs/SECURITY_SPEC.md section 1.5.
 * - feature 72 video routes: the provider webhook (replay safety is the
 *   provider event id unique keys; the provider sends no Idempotency-Key),
 *   lesson scheduling (replays current state from lms_lessons.intent_id plus
 *   request_digest, which binds the required header) and the join handoff
 *   (a one-time capability must never be cached in plain text);
 * - feature 36 FR-018c (J136) cancel, terms draft and terms publish: a retry
 *   must pass the live grant and step-up again, and each replays from its own
 *   stored intent or version;
 * - feature 33 security records (entry procedures, retention policies,
 *   work-order type drafts, round assignments, guard rounds): each service
 *   replays from its own stored intent, only after the live grant and factor
 *   reads, so a stored answer never outlives the authority behind it;
 * - feature 36 operator trial, suspend and lift, and feature 08 manifest admit
 *   and transition: the same rule, each replays from its own stored intent
 *   bound to its actor, only after the live grant and second factor.
 */
export const SkipIdempotency = () => SetMetadata(SKIP_IDEMPOTENCY_KEY, true);
