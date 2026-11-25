/**
 * INV-SEC-080: the release pre-gate's per-address budget
 * (`ReleasePreGateThrottlerGuard`, `RELEASE_PREGATE_LIMIT` /
 * `RELEASE_PREGATE_TTL_MS`) counts every request from one address, not only
 * logins, and it is not `@SkipThrottle`-aware. It must therefore never become
 * the binding login ceiling. The binding invariant, compared as rates so a
 * wider pre-gate window cannot hide a tighter ceiling, is:
 *
 *   RELEASE_PREGATE_LIMIT / RELEASE_PREGATE_TTL_MS
 *     >= AUTH_PASSWORD_LOGIN_SOURCE_LIMIT
 *        / (AUTH_PASSWORD_LOGIN_SOURCE_WINDOW_SECONDS * 1000)
 *
 * A missing or invalid login budget makes the login route refuse every attempt
 * (fail closed), so there is no address ceiling to bind and the comparison is
 * skipped. Integer cross-multiplication uses BigInt because the validated
 * ranges of both windows and limits overflow Number.
 */
import { loadPasswordLoginBudgetConfig } from '../../auth-ceremonies/password-login-budget.helper';
import { releasePreGateBudget } from './release-pregate-budget.helper';

type Env = Readonly<Record<string, string | undefined>>;

export const PRE_GATE_CEILING_VARIABLES = Object.freeze([
  'RELEASE_PREGATE_LIMIT',
  'RELEASE_PREGATE_TTL_MS',
] as const);

/** True when the pre-gate rate is at least the configured login address rate. */
export function preGateCoversLoginAddressBudget(env: Env): boolean {
  return loginAddressCeilingViolations(env).length === 0;
}

/**
 * The pre-gate variables whose configured values make the pre-gate tighter
 * than the login address budget. Empty when the pre-gate covers it, or when
 * the login budget is absent/invalid (the route then refuses every attempt).
 */
export function loginAddressCeilingViolations(env: Env): string[] {
  const login = loadPasswordLoginBudgetConfig(env);
  if (!login.ok) return [];
  const preGate = releasePreGateBudget(env);
  const preGateCapacity =
    BigInt(preGate.limit) * BigInt(login.config.sourceWindowSeconds) * 1_000n;
  const loginCapacity =
    BigInt(login.config.sourceLimit) * BigInt(preGate.ttl_ms);
  return preGateCapacity < loginCapacity ? [...PRE_GATE_CEILING_VARIABLES] : [];
}

/**
 * Boot assertion (fail closed). Names only the configuration variables; a
 * limit value or an address never reaches the error text.
 */
export function assertPreGateCoversLoginAddressBudget(env: Env): void {
  const violations = loginAddressCeilingViolations(env);
  if (violations.length > 0) {
    throw new Error(
      'INV-SEC-080: RELEASE_PREGATE_LIMIT/RELEASE_PREGATE_TTL_MS must be at least the ' +
        'AUTH_PASSWORD_LOGIN_SOURCE_LIMIT per AUTH_PASSWORD_LOGIN_SOURCE_WINDOW_SECONDS ' +
        'login address budget; refusing to boot',
    );
  }
}
