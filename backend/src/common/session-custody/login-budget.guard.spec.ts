import { ExecutionContext, Logger } from '@nestjs/common';
import type { ThrottlerStorage } from '@nestjs/throttler';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { LoginBudgetGuard } from './login-budget.guard';
import { LOGIN_BUDGET_THROTTLER } from './login-budget-guard.helper';

/** Planning values as operator configuration (never code constants). */
const PLANNING: Record<string, string> = {
  AUTH_LOGIN_IDENTIFIER_LIMIT: '5',
  AUTH_LOGIN_IDENTIFIER_WINDOW_SECONDS: '900',
  AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE: '60',
  AUTH_LOGIN_GLOBAL_LIMIT_PER_MINUTE: '300',
  AUTH_CEREMONY_IDENTIFIER_LIMIT: '3',
  AUTH_CEREMONY_IDENTIFIER_WINDOW_SECONDS: '900',
  AUTH_CEREMONY_ADDRESS_LIMIT_PER_MINUTE: '60',
};
const BUDGET_VARS = [
  ...Object.keys(PLANNING),
  'AUTH_BUDGET_ADDRESS_MEASUREMENT_ID',
];

/** Fixed-window fake of the durable storage: one counter per key. */
class FakeStorage implements ThrottlerStorage {
  readonly hits = new Map<string, number>();
  readonly calls: Array<{ key: string; ttl: number; name: string }> = [];
  increment(
    key: string,
    ttl: number,
    _limit: number,
    _block: number,
    name: string,
  ) {
    const totalHits = (this.hits.get(key) ?? 0) + 1;
    this.hits.set(key, totalHits);
    this.calls.push({ key, ttl, name });
    // A fresh window: the true time left on the counter is the whole window.
    return Promise.resolve({
      totalHits,
      timeToExpire: Math.ceil(ttl / 1000),
      isBlocked: false,
      timeToBlockExpire: 0,
    });
  }
}

function ctx(path: string, body: unknown = {}, ip = '203.0.113.7') {
  const headers: Record<string, string> = {};
  const req = { route: { path }, body, ip };
  const res = { setHeader: (n: string, v: string) => (headers[n] = v) };
  const context = {
    getType: () => 'http',
    switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }),
  } as unknown as ExecutionContext;
  return { context, headers };
}

const LOGIN = '/api/v1/auth/web-session/login';

async function denial(
  guard: LoginBudgetGuard,
  path: string,
  body: unknown,
  ip?: string,
) {
  const { context, headers } = ctx(path, body, ip);
  try {
    await guard.canActivate(context);
  } catch (error) {
    return { error: error as DomainException, headers };
  }
  throw new Error('expected a denial');
}

describe('BPA-SESSION-CUSTODY FR-006 login budget guard', () => {
  const saved: Record<string, string | undefined> = {};
  let storage: FakeStorage;
  let guard: LoginBudgetGuard;
  let logs: string[];

  beforeEach(() => {
    for (const k of BUDGET_VARS) saved[k] = process.env[k];
    for (const k of BUDGET_VARS) delete process.env[k];
    Object.assign(process.env, PLANNING);
    storage = new FakeStorage();
    guard = new LoginBudgetGuard(storage);
    logs = [];
    for (const level of ['log', 'warn', 'error'] as const) {
      jest
        .spyOn(Logger.prototype, level)
        .mockImplementation((m: unknown) => void logs.push(String(m)));
    }
  });

  afterEach(() => {
    for (const k of BUDGET_VARS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
    jest.restoreAllMocks();
  });

  it('FR-006 per-identifier: the 6th attempt for one identifier inside the window is denied with 429 and Retry-After', async () => {
    for (let i = 0; i < 5; i += 1) {
      await expect(
        guard.canActivate(ctx(LOGIN, { email: 'Head@School.test' }).context),
      ).resolves.toBe(true);
    }
    const { error, headers } = await denial(guard, LOGIN, {
      email: ' head@school.test ',
    });
    expect(error).toBeInstanceOf(DomainException);
    expect(error.code).toBe(ErrorCode.AUTH_RATE_LIMITED);
    expect(error.getStatus()).toBe(429);
    expect(headers['Retry-After']).toBe('900');
  });

  it('FR-006 a different identifier is still allowed after the first identifier is exhausted', async () => {
    for (let i = 0; i < 6; i += 1) {
      await guard
        .canActivate(ctx(LOGIN, { email: 'a@school.test' }).context)
        .catch(() => false);
    }
    await expect(
      guard.canActivate(ctx(LOGIN, { email: 'b@school.test' }).context),
    ).resolves.toBe(true);
  });

  it('FR-006 transition routes (current, csrf, refresh, logout) are never counted or address-limited', async () => {
    process.env.AUTH_BUDGET_ADDRESS_MEASUREMENT_ID = 'LB-34-run-1';
    process.env.AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE = '1';
    for (const seg of ['current', 'csrf', 'refresh', 'logout']) {
      for (let i = 0; i < 10; i += 1) {
        await expect(
          guard.canActivate(
            ctx(`/api/v1/auth/web-session/${seg}`, { email: 'a@school.test' })
              .context,
          ),
        ).resolves.toBe(true);
      }
    }
    expect(storage.calls).toHaveLength(0);
  });

  it('FR-006 an environment change alters the limit without a code change', async () => {
    process.env.AUTH_LOGIN_IDENTIFIER_LIMIT = '2';
    await guard.canActivate(ctx(LOGIN, { email: 'x@school.test' }).context);
    await guard.canActivate(ctx(LOGIN, { email: 'x@school.test' }).context);
    await expect(
      denial(guard, LOGIN, { email: 'x@school.test' }),
    ).resolves.toBeDefined();

    process.env.AUTH_LOGIN_IDENTIFIER_LIMIT = '10';
    process.env.AUTH_LOGIN_IDENTIFIER_WINDOW_SECONDS = '600';
    await expect(
      guard.canActivate(ctx(LOGIN, { email: 'x@school.test' }).context),
    ).resolves.toBe(true);
    // CTO-LOGIN-BUDGET-001: the strict budget is the (identifier, address) pair.
    const idCall = storage.calls
      .filter((c) => c.key.includes(':pair:') && !c.key.endsWith(':unfamiliar'))
      .pop();
    expect(idCall?.ttl).toBe(600_000);
    const sourceCall = storage.calls
      .filter((c) => c.key.endsWith(':unfamiliar'))
      .pop();
    expect(sourceCall?.ttl).toBe(43_200_000);
  });

  it('FR-006 denial is identity-opaque: same code, message and body for any identifier; no identifier in keys or logs', async () => {
    process.env.AUTH_LOGIN_IDENTIFIER_LIMIT = '1';
    const known = 'registered.head@school.test';
    const unknown = 'nobody-at-all@nowhere.test';
    await guard.canActivate(ctx(LOGIN, { email: known }).context);
    await guard.canActivate(ctx(LOGIN, { email: unknown }).context);
    const a = await denial(guard, LOGIN, { email: known });
    const b = await denial(guard, LOGIN, { email: unknown });
    expect(a.error.getResponse()).toEqual(b.error.getResponse());
    expect(a.error.getStatus()).toBe(b.error.getStatus());
    expect(a.headers).toEqual(b.headers);
    const surfaces = [...storage.hits.keys(), ...logs].join('\n').toLowerCase();
    for (const raw of [known, unknown, '203.0.113.7']) {
      expect(surfaces).not.toContain(raw);
    }
    expect(storage.calls.every((c) => c.name === LOGIN_BUDGET_THROTTLER)).toBe(
      true,
    );
  });

  it('FR-006 the per-address ceiling is report-only until the LB-34 measurement id is recorded', async () => {
    process.env.AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE = '2';
    for (let i = 0; i < 4; i += 1) {
      await expect(
        guard.canActivate(ctx(LOGIN, { email: `u${i}@school.test` }).context),
      ).resolves.toBe(true);
    }
    expect(logs.some((l) => l.includes('report-only'))).toBe(true);

    process.env.AUTH_BUDGET_ADDRESS_MEASUREMENT_ID = 'LB-34-run-1';
    const { error, headers } = await denial(guard, LOGIN, {
      email: 'u9@school.test',
    });
    expect(error.code).toBe(ErrorCode.AUTH_RATE_LIMITED);
    expect(headers['Retry-After']).toBe('60');
  });

  it('FR-006 the global login ceiling refuses across identifiers and addresses', async () => {
    process.env.AUTH_LOGIN_GLOBAL_LIMIT_PER_MINUTE = '3';
    // INV-SEC-123: the address ceiling must sit below the global one.
    process.env.AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE = '2';
    for (let i = 0; i < 3; i += 1) {
      await guard.canActivate(
        ctx(LOGIN, { email: `g${i}@school.test` }, `198.51.100.${i}`).context,
      );
    }
    const { error } = await denial(
      guard,
      LOGIN,
      { email: 'g9@school.test' },
      '198.51.100.99',
    );
    expect(error.code).toBe(ErrorCode.AUTH_RATE_LIMITED);
  });

  it('FR-006 ceremony routes get the per-identifier shape and no global ceiling', async () => {
    const path = '/api/v1/auth/web-session/recovery';
    for (let i = 0; i < 3; i += 1) {
      await guard.canActivate(ctx(path, { email: 'c@school.test' }).context);
    }
    await expect(
      denial(guard, path, { email: 'c@school.test' }),
    ).resolves.toBeDefined();
    expect([...storage.hits.keys()].some((k) => k.includes('global'))).toBe(
      false,
    );
  });

  it('FR-006 unbound budget variables fail closed with 503 and name no value', async () => {
    delete process.env.AUTH_LOGIN_GLOBAL_LIMIT_PER_MINUTE;
    const { error } = await denial(guard, LOGIN, { email: 'z@school.test' });
    expect(error.code).toBe(ErrorCode.AUTH_BUDGET_UNCONFIGURED);
    expect(error.getStatus()).toBe(503);
    expect(storage.calls).toHaveLength(0);
  });

  it('FR-006 non-auth routes ending in a budget segment are not budgeted', async () => {
    for (const path of [
      '/api/v1/onboarding/setup',
      '/api/v1/attendance/policies/current',
      '/api/v1/auth/:mfa',
    ]) {
      await expect(
        guard.canActivate(ctx(path, { email: 'n@school.test' }).context),
      ).resolves.toBe(true);
    }
    expect(storage.calls).toHaveLength(0);
  });
});
