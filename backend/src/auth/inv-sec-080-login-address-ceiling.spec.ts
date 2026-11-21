/**
 * INV-SEC-080 (review F1/F2/F3): the BFF login per-address ceiling is the
 * configured durable abuse budget. The release pre-gate's per-address budget
 * (`ReleasePreGateThrottlerGuard`) is named explicitly and must never be
 * tighter than it; that binding is asserted at boot against the operator template's
 * login-budget values (fixture, bound to `deploy/selfhost/.env.example` by a
 * cross-repo contract; never a real .env) and the real
 * throttler tier list imported from `app.module.ts`. The clause's feature-55
 * `auth.login` claim is bound to the versioned configuration source and the
 * login handler's own `@AbuseBudget` metadata.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { validateAppEnv } from '../app-env-validation';
import {
  ABUSE_BUDGET_CONFIG,
  type BudgetOperationConfig,
} from '../common/abuse-budget/abuse-budget.config';
import { ABUSE_BUDGET_METADATA } from '../common/abuse-budget/abuse-budget-key.helper';
import { AUTH_LOGIN_BUDGET } from '../common/abuse-budget/abuse-budget-routes.helper';
import {
  PRE_GATE_CEILING_VARIABLES,
  assertPreGateCoversLoginAddressBudget,
  loginAddressCeilingViolations,
  preGateCoversLoginAddressBudget,
} from '../common/guards/login-address-ceiling.helper';
import { releasePreGateBudget } from '../common/guards/release-pregate-budget.helper';
import { throttlerTiers } from '../common/guards/throttler-tiers.helper';
import { BffWebSessionController } from './bff-web-session.controller';

const hashKey = Buffer.alloc(32, 9).toString('base64url');

/** Boot-required names unrelated to this invariant. */
const BOOT_BASE: Record<string, string> = {
  DATABASE_URL: 'placeholder',
  SUPABASE_URL: 'https://placeholder.invalid',
  EVENT_FEED_CURSOR_SECRET: 'placeholder',
  SUPABASE_SERVICE_ROLE_KEY: 'placeholder',
  ENCRYPTION_KEY: 'placeholder',
  FRONTEND_URL: 'https://placeholder.invalid',
};

/**
 * `deploy/selfhost/.env.example` — the operator template. The receipt mounts
 * only backend/ (INV-VERIFY-010), so its login-budget values are read from the
 * in-mount fixture, and the cross-repo contract
 * `auth--inv-sec-080-template.test.mjs` proves the real template still matches
 * that fixture. AUTH_CEREMONY_HASH_KEY is a CHANGE_ME placeholder in the
 * template, so a real 32-byte key is substituted before the budget config can
 * report the address budget.
 */
function templateEnv(): Record<string, string> {
  const fixture = JSON.parse(
    readFileSync(
      join(__dirname, 'selfhost-template-login-budget.fixture.json'),
      'utf8',
    ),
  ) as { env: Record<string, string> };
  const env: Record<string, string> = { ...fixture.env };
  env.AUTH_CEREMONY_HASH_KEY = hashKey;
  return env;
}

describe('INV-SEC-080 the pre-gate per-address ceiling cannot bind login first', () => {
  const template = templateEnv();

  it('the real template configures the login address budget above the pre-gate ceiling', () => {
    expect(template.AUTH_PASSWORD_LOGIN_SOURCE_LIMIT).toBe('60');
    expect(template.AUTH_PASSWORD_LOGIN_SOURCE_WINDOW_SECONDS).toBe('60');
    // The template sets no pre-gate override: the documented default applies.
    expect(template.RELEASE_PREGATE_LIMIT).toBeUndefined();
    expect(template.RELEASE_PREGATE_TTL_MS).toBeUndefined();
    expect(releasePreGateBudget(template)).toEqual({
      limit: 120,
      ttl_ms: 60_000,
      invalid: [],
    });
    expect(loginAddressCeilingViolations(template)).toEqual([]);
    expect(preGateCoversLoginAddressBudget(template)).toBe(true);
  });

  it('a pre-gate below the configured login address budget is a violation, rate-normalised', () => {
    // 59/60 s < 60/60 s: the operator re-creates the shared-NAT 429.
    expect(
      loginAddressCeilingViolations({
        ...template,
        RELEASE_PREGATE_LIMIT: '59',
      }),
    ).toEqual([...PRE_GATE_CEILING_VARIABLES]);
    // A wider pre-gate window cannot hide a tighter ceiling: 60/120 s = 30/min.
    expect(
      loginAddressCeilingViolations({
        ...template,
        RELEASE_PREGATE_LIMIT: '60',
        RELEASE_PREGATE_TTL_MS: '120000',
      }),
    ).toEqual([...PRE_GATE_CEILING_VARIABLES]);
    // Equal rate is covered: the durable budget, not the pre-gate, is the ceiling.
    expect(
      loginAddressCeilingViolations({
        ...template,
        RELEASE_PREGATE_LIMIT: '60',
      }),
    ).toEqual([]);
    expect(() =>
      assertPreGateCoversLoginAddressBudget({
        ...template,
        RELEASE_PREGATE_LIMIT: '59',
      }),
    ).toThrow(/INV-SEC-080/);
  });

  it('refuses boot (fail closed) when the configured pre-gate is tighter than the login budget', () => {
    const boot = {
      ...BOOT_BASE,
      AUTH_PASSWORD_LOGIN_IDENTIFIER_LIMIT:
        template.AUTH_PASSWORD_LOGIN_IDENTIFIER_LIMIT,
      AUTH_PASSWORD_LOGIN_IDENTIFIER_WINDOW_SECONDS:
        template.AUTH_PASSWORD_LOGIN_IDENTIFIER_WINDOW_SECONDS,
      AUTH_PASSWORD_LOGIN_SOURCE_LIMIT:
        template.AUTH_PASSWORD_LOGIN_SOURCE_LIMIT,
      AUTH_PASSWORD_LOGIN_SOURCE_WINDOW_SECONDS:
        template.AUTH_PASSWORD_LOGIN_SOURCE_WINDOW_SECONDS,
      AUTH_PASSWORD_LOGIN_GLOBAL_LIMIT:
        template.AUTH_PASSWORD_LOGIN_GLOBAL_LIMIT,
      AUTH_PASSWORD_LOGIN_GLOBAL_WINDOW_SECONDS:
        template.AUTH_PASSWORD_LOGIN_GLOBAL_WINDOW_SECONDS,
      AUTH_CEREMONY_HASH_KEY: hashKey,
    };
    expect(() => validateAppEnv(boot)).not.toThrow();
    for (const RELEASE_PREGATE_LIMIT of ['59', '30']) {
      expect(() => validateAppEnv({ ...boot, RELEASE_PREGATE_LIMIT })).toThrow(
        'INV-SEC-080',
      );
    }
    // 60/120 s is 30/min, below the 60/min login address budget.
    expect(() =>
      validateAppEnv({
        ...boot,
        RELEASE_PREGATE_LIMIT: '60',
        RELEASE_PREGATE_TTL_MS: '120000',
      }),
    ).toThrow('INV-SEC-080');
  });

  it('binds the module throttler tiers to the real app.module list', () => {
    // Same function app.module.ts passes to ThrottlerModule.forRootAsync; a
    // tier added there without a matching login skip fails the behavioural
    // 15-account test in bff-web-session.http.spec.ts.
    const tiers = throttlerTiers(template);
    expect(tiers.length).toBeGreaterThan(0);
    for (const tier of tiers) {
      expect(
        Reflect.getMetadata(
          `THROTTLER:SKIP${tier.name}`,
          BffWebSessionController.prototype.login,
        ),
      ).toBe(true);
    }
  });

  it('binds the feature-55 auth.login budget claim to its real source', () => {
    const metadata = Reflect.getMetadata(
      ABUSE_BUDGET_METADATA,
      BffWebSessionController.prototype.login,
    );
    expect(metadata).toEqual(AUTH_LOGIN_BUDGET);
    expect(AUTH_LOGIN_BUDGET.operation).toBe('auth.login');
    expect(AUTH_LOGIN_BUDGET.target).toEqual([
      { source: 'body', field: 'email' },
    ]);
    const operation: BudgetOperationConfig | undefined =
      ABUSE_BUDGET_CONFIG.operations[AUTH_LOGIN_BUDGET.operation];
    expect(operation).toBeDefined();
    if (!operation)
      throw new Error('auth.login is not in the budget catalogue');
    expect(operation.credentialBearing).toBe(true);
    expect(operation.limits.origin).toBeGreaterThan(0);
    expect(operation.limits.origin_target).toBeGreaterThan(0);
  });
});
