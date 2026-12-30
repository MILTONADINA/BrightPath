import { MemoryThrottlerStorage } from './login-chain.spec-helper';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { LoginBudgetGuard } from './login-budget.guard';
import { releaseCharges } from './budget-ledger.helper';
import {
  chargeUnfamiliarCeilings,
  unfamiliarRetryAfter,
} from './unfamiliar-ceiling-helper';
import {
  unfamiliarBudgetKey,
  type BudgetCeilings,
} from './login-budget.helper';
import {
  budgetRouteClassOf,
  chargeBudgetAttempt,
  LOGIN_BUDGET_THROTTLER,
} from './login-budget-guard.helper';

const HALF_DAY = 43_200_000;
const START = Date.UTC(2026, 11, 9);
const IDENTIFIER = 'owner@school.test';
const PAIR = 'pair-1';
const CEILINGS: BudgetCeilings = {
  identifierLimit: 5,
  identifierCeilingLimit: 25,
  identifierCeilingWindowSeconds: HALF_DAY / 1000,
  identifierCeilingBuckets: 2,
  identifierWindowSeconds: 900,
  addressLimitPerMinute: 60,
  globalLimitPerMinute: 300,
};

describe('SEC-090 unfamiliar rolling ceiling boundary branches', () => {
  let now: number;
  let saved: NodeJS.ProcessEnv;
  let store: MemoryThrottlerStorage;
  const req = () => ({ ip: '203.0.113.7', body: { email: IDENTIFIER } });
  const charge = (request = req(), ceilings = CEILINGS) =>
    chargeUnfamiliarCeilings(
      store,
      request,
      IDENTIFIER,
      PAIR,
      ceilings,
      LOGIN_BUDGET_THROTTLER,
    );
  const opening = () =>
    unfamiliarRetryAfter(
      store,
      req(),
      IDENTIFIER,
      PAIR,
      CEILINGS,
      LOGIN_BUDGET_THROTTLER,
    );

  beforeEach(() => {
    saved = { ...process.env };
    delete process.env.AUTH_CEREMONY_HASH_KEY;
    now = START + 60_000;
    store = new MemoryThrottlerStorage();
    jest.spyOn(Date, 'now').mockImplementation(() => now);
  });
  afterEach(() => {
    process.env = saved;
    jest.restoreAllMocks();
  });

  it('a full previous source bucket advertises one roll, not two, without charging a retry', async () => {
    for (let i = 0; i < 5; i += 1) await charge();
    now += HALF_DAY;
    const before = [...store.rows.entries()].map(([id, row]) => [
      id,
      { ...row },
    ]);
    expect(await opening()).toBe(HALF_DAY / 1000 - 60);
    expect([...store.rows.entries()]).toEqual(before);
    expect(await charge()).toEqual({
      counts: { identifier: 6 },
      retryAfterSeconds: HALF_DAY / 1000 - 60,
    });
    now = START + 2 * HALF_DAY;
    expect(await opening()).toBe(0);
    expect(await charge()).toMatchObject({
      counts: { identifierCeiling: 1 },
    });
  });

  it('uses a smaller configured source allowance and never spends the shared ceiling on refusal', async () => {
    const ceilings = { ...CEILINGS, identifierLimit: 2 };
    await charge(req(), ceilings);
    await charge(req(), ceilings);
    const denied = await charge(req(), ceilings);
    expect(denied).toEqual({
      counts: { identifier: 3 },
      retryAfterSeconds: (2 * HALF_DAY) / 1000 - 60,
    });
    expect(
      await store.peek(
        unfamiliarBudgetKey(IDENTIFIER),
        HALF_DAY,
        LOGIN_BUDGET_THROTTLER,
      ),
    ).toBe(2);
    expect(
      await store.peek(`${PAIR}:unfamiliar`, HALF_DAY, LOGIN_BUDGET_THROTTLER),
    ).toBe(2);
  });

  it('returns both admitted rolling charges after a narrower downstream refusal', async () => {
    const request = req();
    await charge(request);
    await releaseCharges(request, 'pair');
    expect(
      await store.peek(
        unfamiliarBudgetKey(IDENTIFIER),
        HALF_DAY,
        LOGIN_BUDGET_THROTTLER,
      ),
    ).toBe(0);
    expect(
      await store.peek(`${PAIR}:unfamiliar`, HALF_DAY, LOGIN_BUDGET_THROTTLER),
    ).toBe(0);
  });

  it('read-only retry inspection without peek cannot spend any counter', async () => {
    const increment = jest.spyOn(store, 'increment');
    expect(
      await unfamiliarRetryAfter(
        { increment: store.increment.bind(store) },
        req(),
        IDENTIFIER,
        PAIR,
        CEILINGS,
        LOGIN_BUDGET_THROTTLER,
      ),
    ).toBe(0);
    expect(increment).not.toHaveBeenCalled();
  });

  it('storage faults propagate rather than turning a refusal into an allow', async () => {
    jest
      .spyOn(store, 'peek')
      .mockRejectedValueOnce(new Error('counter unavailable'));
    await expect(opening()).rejects.toThrow('counter unavailable');
  });

  it('missing identifiers charge only address and global budgets, never an account', async () => {
    const result = await chargeBudgetAttempt(
      store,
      'login',
      CEILINGS,
      {},
      () => ({ allowed: true }),
    );
    expect(result.counts).toEqual({ identifier: 0, address: 1, global: 1 });
    expect(store.rows.size).toBe(2);
    expect(
      [...store.rows.keys()].every(
        (id) => id.includes(':addr:') || id.includes(':global'),
      ),
    ).toBe(true);
  });

  it('classifies fallback paths without treating an absent route as sign-in', () => {
    expect(budgetRouteClassOf({ path: '/auth/web-session/login' })).toBe(
      'login',
    );
    expect(
      budgetRouteClassOf({ url: '/v1/auth/web-session/login?ignored=1' }),
    ).toBe('login');
    expect(budgetRouteClassOf({})).toBeNull();
  });

  it('non-HTTP contexts do not touch sign-in counters', async () => {
    const context = new ExecutionContextHost([]);
    context.setType('ws');
    expect(await new LoginBudgetGuard(store).canActivate(context)).toBe(true);
    expect(store.rows.size).toBe(0);
  });
});
