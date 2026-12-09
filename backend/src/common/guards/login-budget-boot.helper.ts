/**
 * INV-SEC-123: a per-address sign-in rate at or above the global rate lets one
 * address spend the whole platform ceiling, so the request-time loaders treat
 * it as unconfigured and refuse EVERY sign-in (503 on layer 1, 429 on layer
 * 2). That is the right fail-closed answer at request time, but an operator
 * must learn it at boot, not from a login outage. This check names the
 * variables of each misordered pair (never their values) and, outside an
 * explicit development or test runtime, refuses to boot; there it only warns.
 *
 * Only a pair whose BOTH members parse is judged: an unset or malformed value
 * stays the existing request-time refusal and is not turned into a new boot
 * failure here.
 */
import { Logger } from '@nestjs/common';
import { isExplicitDevelopmentOrTest } from '../runtime-environment';

type Env = Readonly<Record<string, string | undefined>>;

const POSITIVE_INT = /^[1-9][0-9]{0,8}$/;
const num = (env: Env, name: string): bigint | null => {
  const raw = env[name];
  return raw !== undefined && POSITIVE_INT.test(raw) ? BigInt(raw) : null;
};

/** The variable names of every misordered address/source-versus-global pair. */
export function loginBudgetOrderingViolations(env: Env): string[] {
  const out: string[] = [];
  const la = num(env, 'AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE');
  const lg = num(env, 'AUTH_LOGIN_GLOBAL_LIMIT_PER_MINUTE');
  if (la !== null && lg !== null && la >= lg) {
    out.push(
      'AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE',
      'AUTH_LOGIN_GLOBAL_LIMIT_PER_MINUTE',
    );
  }
  const sl = num(env, 'AUTH_PASSWORD_LOGIN_SOURCE_LIMIT');
  const sw = num(env, 'AUTH_PASSWORD_LOGIN_SOURCE_WINDOW_SECONDS');
  const gl = num(env, 'AUTH_PASSWORD_LOGIN_GLOBAL_LIMIT');
  const gw = num(env, 'AUTH_PASSWORD_LOGIN_GLOBAL_WINDOW_SECONDS');
  // Compared as rates (limit per second), by cross-multiplication.
  if (
    sl !== null &&
    sw !== null &&
    gl !== null &&
    gw !== null &&
    sl * gw >= gl * sw
  ) {
    out.push(
      'AUTH_PASSWORD_LOGIN_SOURCE_LIMIT',
      'AUTH_PASSWORD_LOGIN_SOURCE_WINDOW_SECONDS',
      'AUTH_PASSWORD_LOGIN_GLOBAL_LIMIT',
      'AUTH_PASSWORD_LOGIN_GLOBAL_WINDOW_SECONDS',
    );
  }
  return out;
}

/** Boot assertion: names only; a value never reaches the message. */
export function assertLoginBudgetOrdering(env: Env): void {
  const violations = loginBudgetOrderingViolations(env);
  if (violations.length === 0) return;
  const message =
    'INV-SEC-123: a per-address sign-in rate must be below the global sign-in rate ' +
    `(check ${violations.join(', ')})`;
  if (isExplicitDevelopmentOrTest(env.NODE_ENV ?? '')) {
    new Logger('LoginBudgetBoot').warn(
      `${message}; every sign-in would be refused at request time`,
    );
    return;
  }
  throw new Error(`${message}; refusing to boot`);
}
