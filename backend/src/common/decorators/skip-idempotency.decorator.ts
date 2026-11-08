import { SetMetadata } from '@nestjs/common';

export const SKIP_IDEMPOTENCY_KEY = 'skipIdempotency';

/**
 * Exempts a route (or a whole controller) from IdempotencyInterceptor: its
 * responses are never read from nor written to the shared `idempotency_keys`
 * cache. Use it only where replay safety is provided by the endpoint itself.
 *
 * The BFF web-session ceremonies (ADR-005) are the current case: login,
 * refresh and logout are keyed by a session cookie that the interceptor cannot
 * see (it runs before any principal is bound), so every caller shared one
 * anonymous namespace and a second session replaying the same
 * Idempotency-Key received the first session's cached principal and CSRF value.
 * Their replay safety comes from handle rotation and compare-and-set claims.
 * The exemption is recorded in docs/architecture/specs/SECURITY_SPEC.md section
 * 1.5 (session-ceremony exemption), which is the normative basis for it.
 */
export const SkipIdempotency = () => SetMetadata(SKIP_IDEMPOTENCY_KEY, true);
