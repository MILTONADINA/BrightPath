import { releaseAuthorityUnavailable } from '../common/guards/release-admission.guard';
import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { PendingMigrationException } from '../common/pending-schema.helper';
import { Prisma } from '@prisma/client';
import { ACCOUNT_PROBE_EMAIL } from './bff-account-probe.helper';
import { BffRefreshReuseException } from './bff-refresh-family.helper';
import {
  BffSessionLifecycle,
  type BffLifetimePolicy,
} from './bff-session-lifecycle.helper';

const now = Date.parse('2026-09-06T12:00:00Z');
const userId = '20000000-0000-4000-8000-000000000001';
const tenantId = '30000000-0000-4000-8000-000000000001';
const principal = { userId, sub: userId, tenant_id: tenantId };
const policy: BffLifetimePolicy = {
  idleMs: 600000,
  absoluteMs: 3600000,
  loginAttemptMs: 30000,
  refreshAttemptMs: 10000,
};
const binding = {
  userId,
  tenantId,
  scope: 'tenant',
  sessionId: 'session-id',
  generation: 0,
};
const tokens = { accessToken: 'new-access', refreshToken: 'new-refresh' };

describe('BFF private password/refresh/logout orchestration', () => {
  const db = { $queryRaw: jest.fn() };
  const store = {
    beginLogin: jest.fn(),
    probeAvailable: jest.fn(),
    create: jest.fn(),
    load: jest.fn(),
    claimRefresh: jest.fn(),
    finishRefresh: jest.fn(),
    failRefresh: jest.fn(),
    revoke: jest.fn(),
  };
  const provider = { password: jest.fn(), refresh: jest.fn() };
  const strategy = { validateProviderAccessToken: jest.fn() };
  const authenticator = { authenticate: jest.fn() };
  let lifecycle: BffSessionLifecycle;
  const material = () => ({
    binding,
    credentials: {
      accessToken: 'expired-old-access',
      refreshToken: 'old-refresh',
    },
    idleExpiresAt: new Date(now + policy.idleMs),
    absoluteExpiresAt: new Date(now + policy.absoluteMs),
  });

  beforeEach(() => {
    jest.resetAllMocks();
    db.$queryRaw.mockResolvedValue([{ id: userId }]);
    store.beginLogin.mockResolvedValue('login-attempt');
    store.probeAvailable.mockResolvedValue(undefined);
    store.create.mockResolvedValue({ handle: 'new-handle', binding });
    store.load.mockResolvedValue(material());
    store.claimRefresh.mockResolvedValue({
      ...material(),
      attemptId: 'refresh-attempt',
    });
    store.finishRefresh.mockResolvedValue({
      handle: 'rotated-handle',
      binding: { ...binding, generation: 1 },
    });
    store.failRefresh.mockResolvedValue(true);
    store.revoke.mockResolvedValue(true);
    provider.password.mockResolvedValue(tokens);
    provider.refresh.mockResolvedValue(tokens);
    strategy.validateProviderAccessToken.mockResolvedValue(principal);
    authenticator.authenticate.mockResolvedValue(principal);
    lifecycle = new BffSessionLifecycle(
      db,
      store,
      provider,
      strategy,
      authenticator,
      policy,
      () => now,
    );
  });

  it('privately resolves literal email, captures epoch before exchange, then creates and revalidates', async () => {
    const result = await lifecycle.passwordLogin(
      'a_b%\\@example.test',
      ' password ',
    );
    const query = db.$queryRaw.mock.calls[0][0] as Prisma.Sql;
    expect(query.text).toContain('lower(email) = lower($1::text)');
    expect(query.text).not.toMatch(/ILIKE|SELECT \*/i);
    expect(query.text).toContain('LIMIT 2');
    expect(query.values).toEqual(['a_b%\\@example.test']);
    expect(store.beginLogin).toHaveBeenCalledWith(
      userId,
      new Date(now + policy.loginAttemptMs),
    );
    expect(store.beginLogin.mock.invocationCallOrder[0]).toBeLessThan(
      provider.password.mock.invocationCallOrder[0],
    );
    expect(provider.password).toHaveBeenCalledWith(
      'a_b%\\@example.test',
      ' password ',
    );
    expect(store.create).toHaveBeenCalledWith(
      'login-attempt',
      { userId, tenantId, scope: 'tenant' },
      tokens,
      new Date(now + policy.idleMs),
      new Date(now + policy.absoluteMs),
    );
    expect(authenticator.authenticate).toHaveBeenCalledWith('new-handle');
    expect(result).toEqual({
      handle: 'new-handle',
      binding,
      principal,
      absoluteExpiresAt: new Date(now + policy.absoluteMs),
    });
    expect(JSON.stringify(result)).not.toContain('new-refresh');
  });

  it.each([{ rows: [] }, { rows: [{ id: userId }, { id: 'other-id' }] }])(
    'refuses absent/ambiguous identity without exposing lookup %#',
    async ({ rows }) => {
      db.$queryRaw.mockResolvedValue(rows);
      provider.password.mockRejectedValue(
        new UnauthorizedException('Authentication failed'),
      );
      await expect(
        lifecycle.passwordLogin('user@example.test', 'password'),
      ).rejects.toMatchObject({
        status: 401,
        message: 'Authentication failed',
      });
      expect(store.beginLogin).not.toHaveBeenCalled();
      // INV-SEC-082 / review F2: the same dependency calls as a known
      // address make, against one fixed reserved address, never this one.
      expect(store.probeAvailable).toHaveBeenCalledTimes(1);
      expect(provider.password).toHaveBeenCalledTimes(1);
      expect(provider.password).toHaveBeenCalledWith(
        ACCOUNT_PROBE_EMAIL,
        expect.any(String),
        { identifier: 'user@example.test' },
      );
      expect(
        JSON.stringify(
          provider.password.mock.calls.map(([email, password]) => ({
            email,
            password,
          })),
        ),
      ).not.toContain('user@example.test');
    },
  );

  it('redacts identity DB failure and does not call the provider', async () => {
    db.$queryRaw.mockRejectedValue(new Error('private-db-detail'));
    await expect(
      lifecycle.passwordLogin('user@example.test', 'password'),
    ).rejects.toMatchObject({
      status: 503,
      message: releaseAuthorityUnavailable().message,
    });
    expect(provider.password).not.toHaveBeenCalled();
  });

  it('requires the durable attempt acknowledgement before credential exchange', async () => {
    store.beginLogin.mockRejectedValue(
      new ServiceUnavailableException('fixture failure'),
    );
    await expect(
      lifecycle.passwordLogin('user@example.test', 'password'),
    ).rejects.toThrow();
    expect(provider.password).not.toHaveBeenCalled();
  });

  it('rejects a provider subject different from the epoch-bound identity', async () => {
    strategy.validateProviderAccessToken.mockResolvedValue({
      ...principal,
      userId: 'other-user',
    });
    await expect(
      lifecycle.passwordLogin('user@example.test', 'password'),
    ).rejects.toMatchObject({ status: 401 });
    expect(store.create).not.toHaveBeenCalled();
  });

  it('creates explicit identity scope for a verified pretenant account', async () => {
    strategy.validateProviderAccessToken.mockResolvedValue({
      ...principal,
      tenant_id: null,
    });
    await lifecycle.passwordLogin('user@example.test', 'password');
    expect(store.create.mock.calls[0][1]).toEqual({
      userId,
      tenantId: null,
      scope: 'identity',
    });
  });

  it('does not retry a denied provider password exchange', async () => {
    provider.password.mockRejectedValue(
      new UnauthorizedException('Authentication failed'),
    );
    await expect(
      lifecycle.passwordLogin('user@example.test', 'password'),
    ).rejects.toThrow('Authentication failed');
    expect(provider.password).toHaveBeenCalledTimes(1);
    expect(store.create).not.toHaveBeenCalled();
  });

  it('collapses a provider credential diagnostic to the single denied result (INV-SEC-020)', async () => {
    provider.password.mockRejectedValue(
      new UnauthorizedException('Email not confirmed'),
    );
    const failure = lifecycle.passwordLogin('user@example.test', 'password');
    await expect(failure).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(failure).rejects.toThrow(/^Authentication failed$/);
  });

  it('does not recapture a fresh epoch when creation is fenced', async () => {
    store.create.mockRejectedValue(new UnauthorizedException('fenced'));
    await expect(
      lifecycle.passwordLogin('user@example.test', 'password'),
    ).rejects.toThrow('Authentication failed');
    expect(store.beginLogin).toHaveBeenCalledTimes(1);
    expect(provider.password).toHaveBeenCalledTimes(1);
    expect(authenticator.authenticate).not.toHaveBeenCalled();
  });

  it('revokes a newly created handle when the final account/session check fails', async () => {
    authenticator.authenticate.mockRejectedValue(
      new UnauthorizedException('changed'),
    );
    store.revoke.mockRejectedValue(
      new ServiceUnavailableException('cleanup failed'),
    );
    await expect(
      lifecycle.passwordLogin('user@example.test', 'password'),
    ).rejects.toThrow('Authentication failed');
    expect(store.revoke).toHaveBeenCalledWith('new-handle');
  });

  it('refreshes without requiring the expired old access token to authenticate', async () => {
    const result = await lifecycle.refresh('old-handle');
    expect(store.claimRefresh).toHaveBeenCalledWith(
      'old-handle',
      new Date(now + policy.refreshAttemptMs),
    );
    expect(store.claimRefresh.mock.invocationCallOrder[0]).toBeLessThan(
      provider.refresh.mock.invocationCallOrder[0],
    );
    expect(provider.refresh).toHaveBeenCalledWith(
      'old-refresh',
      '20000000-0000-4000-8000-000000000001',
    );
    expect(strategy.validateProviderAccessToken).toHaveBeenCalledTimes(1);
    expect(strategy.validateProviderAccessToken).toHaveBeenCalledWith(
      'new-access',
    );
    expect(authenticator.authenticate).toHaveBeenCalledWith('rotated-handle');
    expect(result.handle).toBe('rotated-handle');
    expect(store.revoke).not.toHaveBeenCalled();
  });

  it('bounds refresh deadline and new idle lifetime by stored absolute expiry', async () => {
    const short = {
      ...material(),
      idleExpiresAt: new Date(now + 2000),
      absoluteExpiresAt: new Date(now + 2500),
    };
    store.load.mockResolvedValue(short);
    store.claimRefresh.mockResolvedValue({
      ...short,
      attemptId: 'refresh-attempt',
    });
    await lifecycle.refresh('old-handle');
    expect(store.claimRefresh).toHaveBeenCalledWith(
      'old-handle',
      new Date(now + 2000),
    );
    expect(store.finishRefresh.mock.calls[0][2]).toEqual(new Date(now + 2500));
  });

  it('SEC-061 clears cookies when claimRefresh refuses an already-revoked family', async () => {
    store.claimRefresh.mockRejectedValue(new BffRefreshReuseException());
    const onEnded = jest.fn();
    await expect(
      lifecycle.refresh('old-handle', onEnded),
    ).rejects.toMatchObject({ status: 401 });
    expect(onEnded).toHaveBeenCalledTimes(1);
    expect(provider.refresh).not.toHaveBeenCalled();
    expect(store.revoke).not.toHaveBeenCalled();
  });

  it('does not exchange credentials after a losing refresh claim', async () => {
    store.claimRefresh.mockRejectedValue(
      new UnauthorizedException('lost race'),
    );
    await expect(lifecycle.refresh('old-handle')).rejects.toThrow('lost race');
    expect(provider.refresh).not.toHaveBeenCalled();
    expect(store.revoke).not.toHaveBeenCalled(); // Do not revoke the winner.
  });

  it.each([{ userId: 'other-user' }, { tenant_id: 'other-tenant' }])(
    'rejects refresh identity substitution %#',
    async (change) => {
      strategy.validateProviderAccessToken.mockResolvedValue({
        ...principal,
        ...change,
      });
      await expect(lifecycle.refresh('old-handle')).rejects.toMatchObject({
        status: 401,
      });
      expect(store.finishRefresh).not.toHaveBeenCalled();
      expect(store.failRefresh).toHaveBeenCalledTimes(1);
      expect(store.revoke).toHaveBeenCalledWith('old-handle');
    },
  );

  it('terminalizes ambiguous provider refresh and never retries even when cleanup fails', async () => {
    provider.refresh.mockRejectedValue(
      new ServiceUnavailableException('Identity provider is unavailable'),
    );
    store.failRefresh.mockRejectedValue(new Error('DB unavailable'));
    store.revoke.mockRejectedValue(new Error('DB unavailable'));
    await expect(lifecycle.refresh('old-handle')).rejects.toThrow(
      'Identity provider is unavailable',
    );
    expect(provider.refresh).toHaveBeenCalledTimes(1);
    expect(store.failRefresh).toHaveBeenCalledWith(
      expect.objectContaining({ attemptId: 'refresh-attempt', binding }),
    );
    expect(store.revoke).toHaveBeenCalledWith('old-handle');
    expect(store.finishRefresh).not.toHaveBeenCalled();
  });

  it('uses historical revocation after a commit followed by a lost finalization acknowledgement', async () => {
    store.finishRefresh.mockRejectedValue(
      new ServiceUnavailableException('acknowledgement lost'),
    );
    store.failRefresh.mockResolvedValue(false); // Old attempt no longer matches ACTIVE row.
    await expect(lifecycle.refresh('old-handle')).rejects.toThrow(
      'acknowledgement lost',
    );
    expect(store.revoke).toHaveBeenCalledWith('old-handle');
    expect(provider.refresh).toHaveBeenCalledTimes(1);
    expect(authenticator.authenticate).not.toHaveBeenCalled();
  });

  it('revokes through the historical handle after post-rotation authority denial', async () => {
    authenticator.authenticate.mockRejectedValue(
      new UnauthorizedException('revoked account'),
    );
    await expect(lifecycle.refresh('old-handle')).rejects.toThrow(
      'revoked account',
    );
    expect(store.revoke).toHaveBeenCalledWith('old-handle');
  });

  it('logs out idempotently without provider validation or ACTIVE session reads', async () => {
    store.revoke.mockResolvedValue(false);
    await expect(
      lifecycle.logout('historical-handle'),
    ).resolves.toBeUndefined();
    expect(store.revoke).toHaveBeenCalledWith('historical-handle');
    expect(store.load).not.toHaveBeenCalled();
    expect(provider.refresh).not.toHaveBeenCalled();
    expect(strategy.validateProviderAccessToken).not.toHaveBeenCalled();
    store.revoke.mockRejectedValue(
      new ServiceUnavailableException('unavailable'),
    );
    await expect(lifecycle.logout('historical-handle')).rejects.toThrow(
      'unavailable',
    );
  });

  it.each([
    { idleMs: 0 },
    { idleMs: policy.absoluteMs + 1 },
    { loginAttemptMs: Infinity },
    { refreshAttemptMs: policy.idleMs + 1 },
    { absoluteMs: 2147483647001 },
  ])('rejects invalid lifetime policy %#', (change) => {
    expect(
      () =>
        new BffSessionLifecycle(db, store, provider, strategy, authenticator, {
          ...policy,
          ...change,
        }),
    ).toThrow('Invalid BFF lifetime policy');
  });

  it('snapshots configuration rather than following later mutation', async () => {
    const mutable = { ...policy };
    lifecycle = new BffSessionLifecycle(
      db,
      store,
      provider,
      strategy,
      authenticator,
      mutable,
      () => now,
    );
    mutable.idleMs = 1;
    await lifecycle.passwordLogin('user@example.test', 'password');
    expect(store.create.mock.calls[0][3]).toEqual(
      new Date(now + policy.idleMs),
    );
  });

  /** The pending-schema 503 names a migration; callers get the registered one. */
  async function expectRegisteredRefusal(outcome: Promise<unknown>) {
    const error: unknown = await outcome.then(
      () => undefined,
      (thrown: unknown) => thrown,
    );
    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect(error).not.toBeInstanceOf(PendingMigrationException);
    expect(
      JSON.stringify((error as ServiceUnavailableException).getResponse()),
    ).toBe(JSON.stringify(releaseAuthorityUnavailable().getResponse()));
  }
  const pending = () =>
    new PendingMigrationException(
      'Web session storage',
      '20260906020000_durable_bff_sessions.sql',
    );

  it('passwordLogin answers the registered refusal, not the pending-migration 503, without calling provider', async () => {
    store.beginLogin.mockRejectedValue(pending());
    await expectRegisteredRefusal(
      lifecycle.passwordLogin('user@example.test', 'password'),
    );
    expect(provider.password).not.toHaveBeenCalled();
  });

  it('refresh answers the registered refusal, not the pending-migration 503, without calling provider.refresh', async () => {
    store.load.mockRejectedValue(pending());
    await expectRegisteredRefusal(lifecycle.refresh('old-handle'));
    expect(provider.refresh).not.toHaveBeenCalled();
  });

  it('logout answers the registered refusal, not the pending-migration 503', async () => {
    store.revoke.mockRejectedValue(pending());
    await expectRegisteredRefusal(lifecycle.logout('handle'));
  });
});

// ------------------------------------------------- BPA-SESSION-CUSTODY D4
import { readEffectiveSecurityParameters as readParams34 } from '../common/session-custody/security-profile.helper';
import { compareWithApprovedProfile as compare34 } from '../common/session-custody/security-profile-comparison.helper';

describe('BPA-SESSION-CUSTODY D4 lifecycle parameters', () => {
  it('BPA-SESSION-CUSTODY D4 BP-BLUEPRINT-0156-AC-001: configured parameters must equal the approved security profile', () => {
    const env = {
      BFF_IDLE_TIMEOUT_SECONDS: '3600',
      BFF_ABSOLUTE_TIMEOUT_SECONDS: '43200',
      BFF_LOGIN_ATTEMPT_SECONDS: '300',
      BFF_REFRESH_ATTEMPT_SECONDS: '30',
    };
    const profile = {
      profileId: 'FIRST_SCHOOL_PORTAL_V1',
      version: 1,
      evidenceMaxAgeSeconds: 3600,
      parameters: {
        entries: {
          'bff.session.idle_seconds': { min: 60, max: 3600 },
          'bff.session.absolute_seconds': { min: 3600, max: 43200 },
          'bff.session.login_attempt_seconds': { min: 30, max: 300 },
          'bff.session.refresh_attempt_seconds': { min: 5, max: 30 },
        },
        required_provider_features: [],
      },
    };
    const effective = readParams34(env);
    expect(
      compare34({
        effective,
        profile,
        providerEvidence: [],
        now: new Date('2026-11-10T00:00:00Z'),
      }).ok,
    ).toBe(true);
    // The lifecycle accepts the approved values (converted to ms), and refuses
    // a refresh window longer than the idle window.
    const ms = (k: keyof typeof env) => Number(env[k]) * 1000;
    const policy = {
      idleMs: ms('BFF_IDLE_TIMEOUT_SECONDS'),
      absoluteMs: ms('BFF_ABSOLUTE_TIMEOUT_SECONDS'),
      loginAttemptMs: ms('BFF_LOGIN_ATTEMPT_SECONDS'),
      refreshAttemptMs: ms('BFF_REFRESH_ATTEMPT_SECONDS'),
    };
    const make = (p: typeof policy) =>
      new BffSessionLifecycle(
        {} as never,
        {} as never,
        {} as never,
        {} as never,
        {} as never,
        p,
      );
    expect(() => make(policy)).not.toThrow();
    expect(() =>
      make({ ...policy, refreshAttemptMs: policy.idleMs + 1 }),
    ).toThrow('Invalid BFF lifetime policy');
  });
});
