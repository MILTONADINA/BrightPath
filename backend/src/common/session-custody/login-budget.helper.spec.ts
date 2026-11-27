import {
  classifyBudgetRoute,
  evaluateBudget,
  identifierBudgetKey,
  readBudgetConfig,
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
    const before = readBudgetConfig(PLANNING);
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
});
