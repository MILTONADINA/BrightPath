import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

let configurationEnv: NodeJS.ProcessEnv;
beforeEach(() => {
  configurationEnv = { ...process.env };
  Object.assign(process.env, {
    TRUST_PROXY_HOPS: '0',
    API_PUBLIC_URL: 'https://api.example.test',
  });
});
afterEach(() => {
  process.env = configurationEnv;
});
import { ACCOUNT_PROBE_EMAIL } from './bff-account-probe.helper';
import {
  expectPrivateAnswer,
  freezeEnvelopeTime,
  uniformApp,
  uniformPost,
} from './security-uniform-http.spec-helper';
import {
  BffSessionLifecycle,
  type BffLifetimePolicy,
} from './bff-session-lifecycle.helper';

/**
 * INV-SEC-082 regression: a refused password login must not answer an
 * unknown address faster than a registered one. The unknown-address branch
 * stops after one SELECT while a registered address also pays beginLogin and
 * the provider's password verification; every refusal is padded to one floor
 * measured on a monotonic clock from the start of the request.
 */
const userId = '20000000-0000-4000-8000-000000000001';
const policy: BffLifetimePolicy = {
  idleMs: 600000,
  absoluteMs: 3600000,
  loginAttemptMs: 30000,
  refreshAttemptMs: 10000,
};
const FLOOR_MS = 400;
const LOOKUP_MS = 5;
const PROVIDER_MS = 150;

function harness(rows: Array<{ id: string }>) {
  let clock = 1000;
  const sleeps: number[] = [];
  const db = {
    $queryRaw: jest.fn(async () => {
      clock += LOOKUP_MS;
      return rows;
    }),
  };
  const store = {
    beginLogin: jest.fn().mockResolvedValue('login-attempt'),
    probeAvailable: jest.fn().mockResolvedValue(undefined),
    create: jest.fn(),
    load: jest.fn(),
    claimRefresh: jest.fn(),
    finishRefresh: jest.fn(),
    failRefresh: jest.fn(),
    revoke: jest.fn(),
  };
  const provider = {
    password: jest.fn(
      async (): Promise<{ accessToken: string; refreshToken: string }> => {
        clock += PROVIDER_MS;
        throw new UnauthorizedException('Authentication failed');
      },
    ),
    refresh: jest.fn(),
  };
  const strategy = { validateProviderAccessToken: jest.fn() };
  const authenticator = { authenticate: jest.fn() };
  const lifecycle = new BffSessionLifecycle(
    db,
    store,
    provider,
    strategy,
    authenticator,
    policy,
    () => Date.parse('2026-09-06T12:00:00Z'),
    {
      refusalFloorMs: FLOOR_MS,
      monotonicNow: () => clock,
      sleep: async (ms: number) => {
        sleeps.push(ms);
        clock += ms;
      },
    },
  );
  const startedAt = clock;
  return {
    lifecycle,
    provider,
    db,
    store,
    strategy,
    authenticator,
    sleeps,
    sleepFor: async (ms: number) => {
      clock += ms;
    },
    elapsed: () => clock - startedAt,
  };
}

describe('BFF password login refusal timing (INV-SEC-082)', () => {
  it('INV-SEC-020 INV-SEC-082 HTTP bytes and bounded clock agree for unknown, wrong, locked, revoked and expired accounts', async () => {
    const frozen = freezeEnvelopeTime();
    const bytes: string[] = [];
    try {
      for (const variant of [
        'unknown',
        'wrong',
        'locked',
        'revoked',
        'expired',
      ]) {
        const h = harness(variant === 'unknown' ? [] : [{ id: userId }]);
        if (variant === 'locked') {
          h.provider.password.mockRejectedValueOnce(
            new UnauthorizedException('private-diagnostic: account locked'),
          );
        }
        if (variant === 'revoked' || variant === 'expired') {
          h.provider.password.mockImplementationOnce(async () => ({
            accessToken: 'a',
            refreshToken: 'r',
          }));
          h.strategy.validateProviderAccessToken.mockRejectedValueOnce(
            new UnauthorizedException(`private-diagnostic: account ${variant}`),
          );
        }
        const app = await uniformApp({ lifecycle: h.lifecycle });
        try {
          const response = await uniformPost(app, 'login', {
            email: 'teacher@example.test',
            password: 'incorrect',
          });
          expect(response.status).toBe(401);
          expectPrivateAnswer(response);
          expect(h.elapsed()).toBe(FLOOR_MS);
          expect(h.provider.password).toHaveBeenCalledTimes(1);
          expect(h.store.create).not.toHaveBeenCalled();
          bytes.push(response.text);
        } finally {
          await app.close();
        }
      }
      expect(bytes).toHaveLength(5);
      for (const body of bytes) expect(body).toBe(bytes[0]);
    } finally {
      frozen.mockRestore();
    }
  });

  it('BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 BP-GLOBAL-AC-003 unknown, wrong-password and provider-locked accounts share the refusal floor and body', async () => {
    const outcomes: unknown[] = [];
    for (const variant of ['unknown', 'wrong-password', 'locked']) {
      const h = harness(variant === 'unknown' ? [] : [{ id: userId }]);
      if (variant === 'locked')
        h.provider.password.mockRejectedValueOnce(
          new UnauthorizedException('Account locked'),
        );
      try {
        await h.lifecycle.passwordLogin('teacher@example.test', 'incorrect');
        throw new Error('Expected a refusal');
      } catch (error) {
        expect(error).toBeInstanceOf(UnauthorizedException);
        if (!(error instanceof UnauthorizedException)) throw error;
        outcomes.push(error.getResponse());
      }
      expect(h.elapsed()).toBe(FLOOR_MS);
      expect(h.provider.password).toHaveBeenCalledTimes(1);
    }
    expect(outcomes[1]).toEqual(outcomes[0]);
    expect(outcomes[2]).toEqual(outcomes[0]);
  });

  it('pads an unknown-address refusal to the same floor as a wrong password', async () => {
    const unknown = harness([]);
    await expect(
      unknown.lifecycle.passwordLogin('nobody@example.test', 'password'),
    ).rejects.toMatchObject({ status: 401, message: 'Authentication failed' });
    // The unknown address pays the same provider call, against the fixed one.
    expect(unknown.provider.password).toHaveBeenCalledTimes(1);
    expect(unknown.provider.password).toHaveBeenCalledWith(
      ACCOUNT_PROBE_EMAIL,
      expect.any(String),
      { identifier: 'nobody@example.test' },
    );

    const known = harness([{ id: userId }]);
    await expect(
      known.lifecycle.passwordLogin('someone@example.test', 'password'),
    ).rejects.toMatchObject({ status: 401, message: 'Authentication failed' });
    expect(known.provider.password).toHaveBeenCalledTimes(1);

    expect(unknown.elapsed()).toBeGreaterThanOrEqual(FLOOR_MS);
    expect(known.elapsed()).toBeGreaterThanOrEqual(FLOOR_MS);
    expect(unknown.elapsed()).toBe(known.elapsed());
  });

  it('pads an ambiguous-address refusal and a redacted outage alike', async () => {
    const ambiguous = harness([{ id: userId }, { id: 'other-id' }]);
    await expect(
      ambiguous.lifecycle.passwordLogin('dup@example.test', 'password'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(ambiguous.elapsed()).toBe(FLOOR_MS);

    const outage = harness([]);
    outage.db.$queryRaw.mockRejectedValueOnce(new Error('private-db-detail'));
    await expect(
      outage.lifecycle.passwordLogin('user@example.test', 'password'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(outage.elapsed()).toBe(FLOOR_MS);
  });

  it('adds no padding once the refusal already took longer than the floor', async () => {
    const slow = harness([]);
    slow.db.$queryRaw.mockImplementationOnce(async () => {
      await slow.sleepFor(FLOOR_MS + 1);
      return [];
    });
    await expect(
      slow.lifecycle.passwordLogin('a@example.test', 'password'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(slow.sleeps).toEqual([]);
    // The lookup alone passed the floor; the unknown address then also pays
    // the provider call a known one pays (review F2), and nothing more.
    expect(slow.elapsed()).toBe(FLOOR_MS + 1 + PROVIDER_MS);
  });

  it('pads with the real monotonic clock and timer by default', async () => {
    const db = { $queryRaw: jest.fn().mockResolvedValue([]) };
    const lifecycle = new BffSessionLifecycle(
      db,
      { probeAvailable: jest.fn().mockResolvedValue(undefined) } as never,
      {
        password: jest
          .fn()
          .mockRejectedValue(
            new UnauthorizedException('Authentication failed'),
          ),
      } as never,
      {} as never,
      {} as never,
      policy,
      Date.now,
      { refusalFloorMs: 30 },
    );
    const startedAt = performance.now();
    await expect(
      lifecycle.passwordLogin('nobody@example.test', 'password'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(performance.now() - startedAt).toBeGreaterThanOrEqual(30);
  });

  it('rejects an invalid refusal floor at construction', () => {
    expect(
      () =>
        new BffSessionLifecycle(
          { $queryRaw: jest.fn() },
          {} as never,
          {} as never,
          {} as never,
          {} as never,
          policy,
          Date.now,
          { refusalFloorMs: -1 },
        ),
    ).toThrow('Invalid BFF lifetime policy');
  });
});
