import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { PendingMigrationException } from '../common/pending-schema.helper';
import { Prisma } from '@prisma/client';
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
const confirmedAt = new Date('2026-09-01T08:00:00.000Z');
/** Identity lookup and the provider-authoritative confirmation read differ. */
const accountRows =
  (confirmation: unknown[] = [{ email_confirmed_at: confirmedAt }]) =>
  (statement: Prisma.Sql) =>
    Promise.resolve(
      statement.text.includes('email_confirmed_at')
        ? confirmation
        : [{ id: userId }],
    );

describe('BFF private password/refresh/logout orchestration', () => {
  const db = { $queryRaw: jest.fn() };
  const store = {
    beginLogin: jest.fn(),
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
    db.$queryRaw.mockImplementation(accountRows());
    store.beginLogin.mockResolvedValue('login-attempt');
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
    // INV-SEC-027: the one device-session record for this sign-in.
    expect(strategy.validateProviderAccessToken).toHaveBeenCalledTimes(1);
    expect(strategy.validateProviderAccessToken).toHaveBeenCalledWith(
      'new-access',
      { recordSession: true },
    );
    const confirmation = db.$queryRaw.mock.calls[1][0] as Prisma.Sql;
    expect(confirmation.text).toContain(
      'SELECT email_confirmed_at FROM auth.users',
    );
    expect(confirmation.text).toContain(
      'WHERE id = $1::uuid AND deleted_at IS NULL',
    );
    expect(confirmation.values).toEqual([userId]);
    expect(result).toEqual({
      handle: 'new-handle',
      binding,
      principal,
      emailConfirmedAt: confirmedAt,
      idleExpiresAt: new Date(now + policy.idleMs),
      absoluteExpiresAt: new Date(now + policy.absoluteMs),
    });
    expect(JSON.stringify(result)).not.toContain('new-refresh');
  });

  it.each([
    ['a NULL column', [{ email_confirmed_at: null }]],
    ['a non-instant value', [{ email_confirmed_at: '2026-09-01' }]],
    ['an Invalid Date', [{ email_confirmed_at: new Date(NaN) }]],
  ])(
    'reads %s as unconfirmed, never as confirmed (INV-SEC-028)',
    async (_name, rows) => {
      db.$queryRaw.mockImplementation(accountRows(rows));
      await expect(lifecycle.emailConfirmedAt(userId)).resolves.toBeNull();
    },
  );

  it.each([{ rows: [] }, { rows: [{}, {}] }, { rows: null }])(
    'refuses a missing, deleted or ambiguous account row on the confirmation read %#',
    async ({ rows }) => {
      db.$queryRaw.mockResolvedValue(rows);
      await expect(lifecycle.emailConfirmedAt(userId)).rejects.toMatchObject({
        status: 401,
        message: 'Authentication failed',
      });
    },
  );

  it('redacts a confirmation-read DB failure as unavailable', async () => {
    db.$queryRaw.mockRejectedValue(new Error('private-db-detail'));
    await expect(lifecycle.emailConfirmedAt(userId)).rejects.toMatchObject({
      status: 503,
      message: 'Authentication is unavailable',
    });
  });

  it('revokes the new handle when the confirmation read fails after creation', async () => {
    db.$queryRaw.mockImplementation((statement: Prisma.Sql) =>
      statement.text.includes('email_confirmed_at')
        ? Promise.reject(new Error('private-db-detail'))
        : Promise.resolve([{ id: userId }]),
    );
    await expect(
      lifecycle.passwordLogin('user@example.test', 'password'),
    ).rejects.toMatchObject({
      status: 503,
      message: 'Authentication is unavailable',
    });
    expect(store.create).toHaveBeenCalledTimes(1);
    expect(store.revoke).toHaveBeenCalledWith('new-handle');
  });

  it.each([{ rows: [] }, { rows: [{ id: userId }, { id: 'other-id' }] }])(
    'refuses absent/ambiguous identity without exposing lookup %#',
    async ({ rows }) => {
      db.$queryRaw.mockResolvedValue(rows);
      await expect(
        lifecycle.passwordLogin('user@example.test', 'password'),
      ).rejects.toMatchObject({
        status: 401,
        message: 'Authentication failed',
      });
      expect(store.beginLogin).not.toHaveBeenCalled();
      expect(provider.password).not.toHaveBeenCalled();
    },
  );

  it('redacts identity DB failure and does not call the provider', async () => {
    db.$queryRaw.mockRejectedValue(new Error('private-db-detail'));
    await expect(
      lifecycle.passwordLogin('user@example.test', 'password'),
    ).rejects.toMatchObject({
      status: 503,
      message: 'Authentication is unavailable',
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
    expect(provider.refresh).toHaveBeenCalledWith('old-refresh');
    expect(strategy.validateProviderAccessToken).toHaveBeenCalledTimes(1);
    // INV-SEC-027: refresh re-records the device session; intake never does.
    expect(strategy.validateProviderAccessToken).toHaveBeenCalledWith(
      'new-access',
      { recordSession: true },
    );
    expect(authenticator.authenticate).toHaveBeenCalledWith('rotated-handle');
    expect(result.handle).toBe('rotated-handle');
    expect(result.emailConfirmedAt).toEqual(confirmedAt);
    expect((db.$queryRaw.mock.calls[0][0] as Prisma.Sql).values).toEqual([
      userId,
    ]);
    expect(store.revoke).not.toHaveBeenCalled();
  });

  it('revokes through the historical handle when the confirmation read fails after rotation', async () => {
    db.$queryRaw.mockResolvedValue([]);
    await expect(lifecycle.refresh('old-handle')).rejects.toMatchObject({
      status: 401,
    });
    expect(store.finishRefresh).toHaveBeenCalledTimes(1);
    expect(store.revoke).toHaveBeenCalledWith('old-handle');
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

  it('passwordLogin propagates PendingMigrationException from store.beginLogin without calling provider', async () => {
    store.beginLogin.mockRejectedValue(
      new PendingMigrationException(
        'Web session storage',
        '20260906020000_durable_bff_sessions.sql',
      ),
    );
    await expect(
      lifecycle.passwordLogin('user@example.test', 'password'),
    ).rejects.toBeInstanceOf(PendingMigrationException);
    expect(provider.password).not.toHaveBeenCalled();
  });

  it('refresh propagates PendingMigrationException from store.load without calling provider.refresh', async () => {
    store.load.mockRejectedValue(
      new PendingMigrationException(
        'Web session storage',
        '20260906020000_durable_bff_sessions.sql',
      ),
    );
    await expect(lifecycle.refresh('old-handle')).rejects.toBeInstanceOf(
      PendingMigrationException,
    );
    expect(provider.refresh).not.toHaveBeenCalled();
  });

  it('logout propagates PendingMigrationException from store.revoke', async () => {
    store.revoke.mockRejectedValue(
      new PendingMigrationException(
        'Web session storage',
        '20260906020000_durable_bff_sessions.sql',
      ),
    );
    await expect(lifecycle.logout('handle')).rejects.toBeInstanceOf(
      PendingMigrationException,
    );
  });
});
