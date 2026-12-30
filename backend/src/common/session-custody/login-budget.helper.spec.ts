import {
  classifyBudgetRoute,
  evaluateBudget,
  identifierBudgetKey,
  readBudgetConfig,
  UNFAMILIAR_ACCOUNT_DAY_SECONDS,
  UNFAMILIAR_ACCOUNT_FAILURES_PER_DAY,
} from './login-budget.helper';

const PLANNING = {
  AUTH_LOGIN_IDENTIFIER_LIMIT: '5',
  AUTH_LOGIN_IDENTIFIER_WINDOW_SECONDS: '900',
  AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE: '60',
  AUTH_LOGIN_GLOBAL_LIMIT_PER_MINUTE: '300',
  AUTH_CEREMONY_IDENTIFIER_LIMIT: '3',
  AUTH_CEREMONY_IDENTIFIER_WINDOW_SECONDS: '900',
  AUTH_CEREMONY_ADDRESS_LIMIT_PER_MINUTE: '60',
};
const counts = (identifier: number, address = 1, global = 1) => ({
  identifier,
  address,
  global,
});

describe('BPA-SESSION-CUSTODY FR-006 login and ceremony budgets', () => {
  it('FR-006: budgets are read from environment variables without a code change', () => {
    const c = readBudgetConfig(PLANNING);
    expect(c.login).toEqual({
      identifierLimit: 5,
      identifierCeilingLimit: 25,
      identifierCeilingWindowSeconds: 43_200,
      identifierCeilingBuckets: 2,
      identifierWindowSeconds: 900,
      addressLimitPerMinute: 60,
      globalLimitPerMinute: 300,
    });
    expect(c.ceremony?.globalLimitPerMinute).toBeNull();
    expect(c.unbound).toEqual([]);
  });

  it('FR-006: unset budgets are reported and refuse login (no compiled default)', () => {
    const c = readBudgetConfig({});
    expect(c.login).toBeNull();
    expect(c.unbound).toContain('AUTH_LOGIN_IDENTIFIER_LIMIT');
    expect(evaluateBudget('login', c, counts(1))).toEqual({
      allowed: false,
      ceiling: 'unconfigured',
      retryAfterSeconds: null,
    });
  });

  it('FR-006: the sixth attempt for one identifier in the window is refused', () => {
    const c = readBudgetConfig(PLANNING);
    expect(evaluateBudget('login', c, counts(5)).allowed).toBe(true);
    expect(evaluateBudget('login', c, counts(6))).toEqual({
      allowed: false,
      ceiling: 'identifier',
      retryAfterSeconds: 900,
    });
  });

  it('FR-006: the global login ceiling applies; ceremonies have none', () => {
    const c = readBudgetConfig(PLANNING);
    expect(evaluateBudget('login', c, counts(1, 1, 301))).toMatchObject({
      ceiling: 'global',
    });
    expect(evaluateBudget('ceremony', c, counts(1, 1, 10_000)).allowed).toBe(
      true,
    );
  });

  it('FR-006: the address ceiling is report-only until the staging measurement is recorded', () => {
    // INV-SEC-123 (changed expectation): report-only only in explicit dev/test.
    const before = readBudgetConfig({ ...PLANNING, NODE_ENV: 'test' });
    expect(evaluateBudget('login', before, counts(1, 61))).toEqual({
      allowed: true,
      addressReportOnly: true,
    });
    const after = readBudgetConfig({
      ...PLANNING,
      AUTH_BUDGET_ADDRESS_MEASUREMENT_ID: 'LB-34-run-1',
    });
    expect(evaluateBudget('login', after, counts(1, 61))).toMatchObject({
      ceiling: 'address',
    });
  });

  it('FR-006: transition routes are never budgeted or address-limited', () => {
    for (const r of ['current', 'csrf', 'refresh', 'logout']) {
      expect(classifyBudgetRoute(r)).toBe('transition');
      expect(
        evaluateBudget('transition', readBudgetConfig({}), counts(99, 99, 99))
          .allowed,
      ).toBe(true);
    }
    expect(classifyBudgetRoute('login')).toBe('login');
    expect(classifyBudgetRoute('recovery')).toBe('ceremony');
    expect(classifyBudgetRoute('profile')).toBeNull();
  });

  it('FR-006: identifier keys are normalised digests, never the raw identifier', () => {
    const a = identifierBudgetKey('login', ' Head@School.example ');
    expect(a).toBe(identifierBudgetKey('login', 'head@school.example'));
    expect(a).not.toContain('school');
    expect(a).toMatch(/^budget:login:id:[0-9a-f]{64}$/);
  });

  it('FR-006: malformed values are unbound, not coerced', () => {
    const c = readBudgetConfig({
      ...PLANNING,
      AUTH_LOGIN_IDENTIFIER_LIMIT: '5.5',
    });
    expect(c.login).toBeNull();
    expect(c.unbound).toEqual(['AUTH_LOGIN_IDENTIFIER_LIMIT']);
  });

  // INV-SEC-123 (CTO-LOGIN-BUDGET-001, round 1b AE-U1).
  it('INV-SEC-123: the address ceiling is enforced in any runtime that is not explicit development or test, without a measurement id', () => {
    for (const env of [
      {},
      { NODE_ENV: 'production' },
      { NODE_ENV: 'staging' },
      { NODE_ENV: 'test', VERCEL: '1' },
      { NODE_ENV: 'development', VERCEL_ENV: 'preview' },
    ]) {
      const c = readBudgetConfig({ ...PLANNING, ...env });
      expect(c.addressEnforced).toBe(true);
      expect(
        evaluateBudget('login', c, { identifier: 1, address: 61, global: 1 }),
      ).toMatchObject({ allowed: false, ceiling: 'address' });
    }
    for (const nodeEnv of ['test', 'development']) {
      const c = readBudgetConfig({ ...PLANNING, NODE_ENV: nodeEnv });
      expect(c.addressEnforced).toBe(false);
    }
  });

  it('INV-SEC-123: an address ceiling at or above the global ceiling is unconfigured and refuses login', () => {
    const c = readBudgetConfig({
      ...PLANNING,
      AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE: '300',
    });
    expect(c.login).toBeNull();
    expect(c.unbound).toContain('AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE');
  });

  it('CTO-LOGIN-BUDGET-001: the unfamiliar-address account ceiling caps the sum of two half-day buckets at half the daily 50, and the strict budget refuses first', () => {
    const c = readBudgetConfig(PLANNING);
    expect(UNFAMILIAR_ACCOUNT_FAILURES_PER_DAY).toBe(50);
    expect(c.login?.identifierCeilingLimit).toBe(25);
    expect(c.login?.identifierCeilingBuckets).toBe(2);
    // Two buckets of 12 h: any 24 h can hold at most 2 x 25 = 50 admitted.
    expect((c.login?.identifierCeilingWindowSeconds ?? 0) * 2).toBe(
      UNFAMILIAR_ACCOUNT_DAY_SECONDS,
    );
    const ok = { identifier: 1, address: 1, global: 1 };
    expect(
      evaluateBudget('login', c, { ...ok, identifierCeiling: 25 }).allowed,
    ).toBe(true);
    expect(
      evaluateBudget('login', c, { ...ok, identifierCeiling: 26 }),
    ).toMatchObject({
      allowed: false,
      ceiling: 'identifier-ceiling',
      retryAfterSeconds: 43_200,
    });
  });
});
