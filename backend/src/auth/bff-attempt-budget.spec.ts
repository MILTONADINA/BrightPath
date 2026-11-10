import { HttpException, HttpStatus } from '@nestjs/common';
import { BffRecoveryLifecycle } from './bff-recovery.helper';
import { BffMfaLifecycle } from './bff-mfa.helper';
import {
  CODE_ATTEMPT_BUDGET,
  RECOVERY_REQUEST_BUDGET,
  postgresAttemptBudget,
  type BffAttemptBudget,
} from './bff-attempt-budget.helper';
import { incrementRateLimit } from '../cache/postgres-throttler.queries';

/**
 * Per-identity budgets (SECURITY_SPEC 1.2, feature-34): the per-source throttle
 * alone lets a rotating-IP attacker mail-bomb one address or guess codes for one
 * session. These cases prove the budget holds across callers and sources.
 */

jest.mock('../cache/postgres-throttler.queries', () => ({
  incrementRateLimit: jest.fn(),
}));

const counts = new Map<string, number>();
const incrementMock = incrementRateLimit as jest.Mock;
incrementMock.mockImplementation(
  async (_db: unknown, input: { identifier: string; limit: number }) => {
    const next = (counts.get(input.identifier) ?? 0) + 1;
    counts.set(input.identifier, next);
    return [
      {
        count: next,
        blocked_until:
          next > input.limit ? new Date(Date.now() + 60_000) : null,
      },
    ];
  },
);

beforeEach(() => {
  counts.clear();
  process.env.ENCRYPTION_KEY = 'b'.repeat(48);
});

describe('postgresAttemptBudget', () => {
  it('allows up to the limit per subject, then refuses, independently per subject', async () => {
    const budget = postgresAttemptBudget({} as never);
    const limit = { max: 3, windowMs: 3_600_000 };
    const results: boolean[] = [];
    for (let i = 0; i < 4; i += 1)
      results.push(
        await budget.allow('recovery-request', 'a@school.example', limit),
      );
    expect(results).toEqual([true, true, true, false]);
    expect(
      await budget.allow('recovery-request', 'b@school.example', limit),
    ).toBe(true);
  });

  it('stores only a keyed digest of the subject, never the subject itself', async () => {
    const budget = postgresAttemptBudget({} as never);
    await budget.allow('recovery-request', 'victim@school.example', {
      max: 3,
      windowMs: 3_600_000,
    });
    const identifiers = [...counts.keys()];
    expect(identifiers).toHaveLength(1);
    expect(identifiers[0]).not.toContain('victim');
    expect(identifiers[0]).not.toContain('school.example');
  });

  it('fails closed with 503 when the counter store is unavailable', async () => {
    incrementMock.mockRejectedValueOnce(new Error('connection refused'));
    const budget = postgresAttemptBudget({} as never);
    await expect(
      budget.allow('mfa-code', 'user-1', CODE_ATTEMPT_BUDGET),
    ).rejects.toMatchObject({ status: 503 });
  });
});

function recoveryWithBudget(budget: BffAttemptBudget) {
  const provider = {
    requestRecovery: jest.fn(async () => undefined),
    verifyRecovery: jest.fn(),
    updatePassword: jest.fn(),
    signOutGlobal: jest.fn(),
  };
  const lifecycle = new BffRecoveryLifecycle(
    { revokeAll: jest.fn() } as never,
    provider as never,
    { validateProviderAccessToken: jest.fn() } as never,
    budget,
  );
  return { lifecycle, provider };
}

describe('recovery request budget (identifier, not source)', () => {
  it('sends at most three recovery mails per address, whatever the caller source', async () => {
    const { lifecycle, provider } = recoveryWithBudget(
      postgresAttemptBudget({} as never),
    );
    for (let i = 0; i < 6; i += 1)
      await expect(
        lifecycle.request('Victim@School.example'),
      ).resolves.toBeUndefined();
    expect(provider.requestRecovery).toHaveBeenCalledTimes(
      RECOVERY_REQUEST_BUDGET.max,
    );
  });

  it('answers identically once the budget is spent (no account signal)', async () => {
    const { lifecycle, provider } = recoveryWithBudget({
      allow: jest.fn(async () => false),
    });
    await expect(lifecycle.request('a@b.example')).resolves.toBeUndefined();
    expect(provider.requestRecovery).not.toHaveBeenCalled();
  });

  it('still answers identically when the budget store fails', async () => {
    const { lifecycle, provider } = recoveryWithBudget({
      allow: jest.fn(async () => {
        throw new Error('store down');
      }),
    });
    await expect(lifecycle.request('a@b.example')).resolves.toBeUndefined();
    expect(provider.requestRecovery).not.toHaveBeenCalled();
  });
});

function mfaWithBudget(budget: BffAttemptBudget) {
  const userId = '20000000-0000-4000-8000-00000000000b';
  const tenantId = '30000000-0000-4000-8000-00000000000b';
  const principal = {
    sub: userId,
    userId,
    email: 'owner@school.example',
    tenant_id: tenantId,
    role: 'authenticated',
    sessionId: 'provider-session',
    amr: [{ method: 'totp', timestamp: Math.floor(Date.now() / 1000) }],
  };
  const provider = {
    listFactors: jest.fn(async () => [
      { id: 'factor-1', type: 'totp', status: 'verified' },
    ]),
    enrollTotp: jest.fn(),
    challengeFactor: jest.fn(async () => 'challenge-1'),
    verifyFactor: jest.fn(async () => {
      throw new Error('provider refused');
    }),
    deleteFactor: jest.fn(),
    signOut: jest.fn(),
  };
  const store = {
    load: jest.fn(async () => ({
      binding: { userId, tenantId, sessionId: 'bff', generation: 0 },
      credentials: { accessToken: 'a', refreshToken: 'r' },
    })),
    claimRefresh: jest.fn(),
    finishRefresh: jest.fn(),
    failRefresh: jest.fn(),
    revoke: jest.fn(),
    revokeAll: jest.fn(),
  };
  const lifecycle = new BffMfaLifecycle(
    store as never,
    provider as never,
    { password: jest.fn() } as never,
    { validateProviderAccessToken: jest.fn() } as never,
    { authenticate: jest.fn(async () => principal) } as never,
    { idleMs: 900_000, absoluteMs: 3_600_000, refreshAttemptMs: 30_000 },
    () => Date.now(),
    budget,
  );
  return { lifecycle, provider };
}

describe('TOTP challenge budget (per session user)', () => {
  it('refuses the sixth code attempt in the window before the provider is called', async () => {
    const { lifecycle, provider } = mfaWithBudget(
      postgresAttemptBudget({} as never),
    );
    for (let i = 0; i < CODE_ATTEMPT_BUDGET.max; i += 1)
      await expect(lifecycle.challenge('handle', '000000')).rejects.toThrow();
    provider.verifyFactor.mockClear();

    const sixth = await lifecycle.challenge('handle', '000000').catch((e) => e);
    expect(sixth).toBeInstanceOf(HttpException);
    expect((sixth as HttpException).getStatus()).toBe(
      HttpStatus.TOO_MANY_REQUESTS,
    );
    expect(provider.verifyFactor).not.toHaveBeenCalled();
  });

  it('counts elevation attempts before any password grant', async () => {
    const budget: BffAttemptBudget = {
      allow: jest.fn(async () => false),
    };
    const { lifecycle, provider } = mfaWithBudget(budget);
    const error = await lifecycle
      .elevate('handle', 'pw', '123456')
      .catch((e) => e);
    expect((error as HttpException).getStatus()).toBe(
      HttpStatus.TOO_MANY_REQUESTS,
    );
    expect(provider.verifyFactor).not.toHaveBeenCalled();
    expect(budget.allow).toHaveBeenCalledWith(
      'mfa-code',
      '20000000-0000-4000-8000-00000000000b',
      CODE_ATTEMPT_BUDGET,
    );
  });
});
