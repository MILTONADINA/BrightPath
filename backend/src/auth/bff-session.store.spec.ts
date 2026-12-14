import { releaseAuthorityUnavailable } from '../common/guards/release-admission.guard';
import { randomBytes } from 'node:crypto';
import { Prisma } from '@prisma/client';
import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  PendingMigrationException,
  PENDING_MIGRATION,
} from '../common/pending-schema.helper';
import {
  BffSessionCrypto,
  type BffCredentialBinding,
} from './bff-session-crypto.helper';
import { BffSessionStore } from './bff-session.store';

const binding: BffCredentialBinding = {
  sessionId: '10000000-0000-4000-8000-000000000001',
  userId: '20000000-0000-4000-8000-000000000001',
  scope: 'tenant',
  tenantId: '30000000-0000-4000-8000-000000000001',
  generation: 0,
};
const tokens = {
  accessToken: 'provider-access-canary',
  refreshToken: 'provider-refresh-canary',
};
const future = () => new Date(Date.now() + 600000);

describe('BFF typed custody/store adapter', () => {
  const crypto = new BffSessionCrypto('k1', [
    { id: 'k1', handleKey: randomBytes(32), encryptionKey: randomBytes(32) },
  ]);
  const { handle, digest } = crypto.createHandle();
  const db = { $queryRaw: jest.fn() };
  const store = new BffSessionStore(db, crypto);
  const idleExpiresAt = future();
  const absoluteExpiresAt = new Date(idleExpiresAt.getTime() + 600000);
  const row = () => ({
    id: binding.sessionId,
    user_id: binding.userId,
    scope: binding.scope,
    tenant_id: binding.tenantId,
    generation: 0,
    handle_hash: digest,
    state: 'ACTIVE',
    credential_envelope: crypto.encrypt(tokens, binding),
    idle_expires_at: idleExpiresAt,
    absolute_expires_at: absoluteExpiresAt,
  });
  beforeEach(() => db.$queryRaw.mockReset());

  it('creates only through a fresh admitted attempt and stores encrypted credentials and keyed handle', async () => {
    db.$queryRaw
      .mockResolvedValueOnce([{ epoch: 0 }])
      .mockResolvedValueOnce([{ ok: true }]);
    const attempt = await store.beginLogin(binding.userId, future());
    const result = await store.create(
      attempt,
      binding,
      tokens,
      future(),
      future(),
    );
    const statement = db.$queryRaw.mock.calls[1][0] as Prisma.Sql;
    expect(statement.text).toContain('public.bff_create_session');
    expect(statement.values[0]).toBe(attempt);
    expect(statement.values).toContain(crypto.digestHandle(result.handle));
    expect(statement.values).not.toContain(result.handle);
    expect(statement.values).not.toContain(tokens.accessToken);
    expect(statement.values).not.toContain(tokens.refreshToken);
    expect(
      crypto.decrypt(statement.values[6] as string, result.binding),
    ).toEqual(tokens);
    expect(result.binding.generation).toBe(0);
  });

  it('loads only matching active material and decrypts it privately', async () => {
    db.$queryRaw.mockResolvedValue([row()]);
    expect(await store.load(handle)).toEqual({
      binding,
      credentials: tokens,
      idleExpiresAt,
      absoluteExpiresAt,
    });
    expect((db.$queryRaw.mock.calls[0][0] as Prisma.Sql).values).toEqual([
      digest,
    ]);
  });

  it.each(['', 'invalid', 'k1.' + 'A'.repeat(42) + 'B'])(
    'refuses bad handles before any query (%#)',
    async (bad) => {
      await expect(store.load(bad)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      await expect(store.revoke(bad)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      await expect(store.claimRefresh(bad, future())).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(db.$queryRaw).not.toHaveBeenCalled();
    },
  );

  it.each(
    [
      [],
      null,
      [null],
      [row(), row()],
      [{ ...row(), state: 'REVOKED' }],
      [{ ...row(), handle_hash: 'another-hash' }],
      [{ ...row(), credential_envelope: '' }],
      [{ ...row(), credential_envelope: 'broken-secret-canary' }],
      [{ ...row(), generation: 1 }],
      [{ ...row(), idle_expires_at: undefined }],
      [{ ...row(), absolute_expires_at: new Date(NaN) }],
      [
        {
          ...row(),
          idle_expires_at: new Date(absoluteExpiresAt.getTime() + 1),
        },
      ],
    ].map((rows) => ({ rows })),
  )(
    'refuses missing, substituted or corrupt stored material (%#)',
    async ({ rows }) => {
      db.$queryRaw.mockResolvedValue(rows);
      await expect(store.load(handle)).rejects.toThrow(
        'BFF session is unavailable',
      );
    },
  );

  it('carries exactly the database-claimed attempt/generation into refresh finalization', async () => {
    db.$queryRaw.mockImplementationOnce(async (sql: Prisma.Sql) => [
      { ...row(), state: 'REFRESHING', refresh_attempt: sql.values[1] },
    ]);
    db.$queryRaw.mockResolvedValueOnce([{ ok: true }]);
    const claim = await store.claimRefresh(handle, future());
    expect(claim.binding).toEqual(binding);
    db.$queryRaw.mockResolvedValueOnce([{ ok: true }]);
    const result = await store.finishRefresh(claim, tokens, future());
    const statement = db.$queryRaw.mock.calls[2][0] as Prisma.Sql;
    expect(statement.values.slice(0, 4)).toEqual([
      binding.sessionId,
      binding.userId,
      claim.attemptId,
      0,
    ]);
    expect(result.binding.generation).toBe(1);
    expect(result.handle).not.toBe(handle);
    expect(
      crypto.decrypt(statement.values[5] as string, result.binding),
    ).toEqual(tokens);
    db.$queryRaw.mockResolvedValueOnce([{ ok: true }]);
    expect(await store.failRefresh(claim)).toBe(true);
    expect((db.$queryRaw.mock.calls[3][0] as Prisma.Sql).values).toEqual([
      binding.sessionId,
      binding.userId,
      claim.attemptId,
      0,
    ]);
  });

  it('never returns credentials for a mismatched or undecodable refresh claim and never retries it', async () => {
    for (const overrides of [
      { refresh_attempt: 'wrong' },
      { credential_envelope: 'corrupt' },
    ]) {
      db.$queryRaw.mockImplementationOnce(async (sql: Prisma.Sql) => [
        {
          ...row(),
          state: 'REFRESHING',
          refresh_attempt: sql.values[1],
          ...overrides,
        },
      ]);
      await expect(store.claimRefresh(handle, future())).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    }
    expect(db.$queryRaw).toHaveBeenCalledTimes(2);
  });

  it('fails closed on denied creation/finalization and preserves idempotent revocation results', async () => {
    db.$queryRaw.mockResolvedValue([{ ok: false }]);
    await expect(
      store.create('attempt', binding, tokens, future(), future()),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(
      store.finishRefresh(
        {
          binding,
          credentials: tokens,
          attemptId: 'attempt',
          idleExpiresAt,
          absoluteExpiresAt,
        },
        tokens,
        future(),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(await store.revoke(handle)).toBe(false);
    db.$queryRaw.mockResolvedValue([{ ok: true }]);
    expect(await store.revoke(handle)).toBe(true);
    db.$queryRaw.mockResolvedValue([{ epoch: 1 }]);
    await store.revokeAll(binding.userId);
  });

  it.each(
    [[], null, [{}], [{ ok: 'true' }], [{ ok: true }, { ok: true }]].map(
      (result) => ({ result }),
    ),
  )('rejects ambiguous mutation acknowledgements (%#)', async ({ result }) => {
    db.$queryRaw.mockResolvedValue(result);
    await expect(store.revoke(handle)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it.each(
    [
      [],
      null,
      [{}],
      [{ epoch: -1 }],
      [{ epoch: 1.5 }],
      [{ epoch: 1 }, { epoch: 2 }],
    ].map((result) => ({ result })),
  )('requires one integer epoch acknowledgement (%#)', async ({ result }) => {
    db.$queryRaw.mockResolvedValue(result);
    await expect(
      store.beginLogin(binding.userId, future()),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(store.revokeAll(binding.userId)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('probeAvailable is one read-only RPC keyed to no session and no account', async () => {
    db.$queryRaw.mockResolvedValue([]);
    await expect(store.probeAvailable()).resolves.toBeUndefined();
    expect(db.$queryRaw).toHaveBeenCalledTimes(1);
    const statement = db.$queryRaw.mock.calls[0][0] as Prisma.Sql;
    expect(statement.text).toContain('public.bff_read_session');
    expect(statement.text).not.toMatch(/INSERT|UPDATE|DELETE|begin_login/i);
    expect(statement.values).toHaveLength(1);
    expect(statement.values).not.toContain(binding.userId);
  });

  it('probeAvailable refuses a non-array answer and a storage failure with the registered 503', async () => {
    db.$queryRaw.mockResolvedValue(undefined);
    await expect(store.probeAvailable()).rejects.toThrow(
      releaseAuthorityUnavailable().message,
    );
    db.$queryRaw.mockRejectedValue(new Error('private storage detail'));
    await expect(store.probeAvailable()).rejects.toThrow(
      releaseAuthorityUnavailable().message,
    );
  });

  it('attempts generated-handle cleanup on a lost creation acknowledgement, including cleanup outage', async () => {
    db.$queryRaw.mockRejectedValue(
      new Error('private acknowledgement failure'),
    );
    await expect(
      store.create('attempt', binding, tokens, future(), future()),
    ).rejects.toThrow(releaseAuthorityUnavailable().message);
    expect(db.$queryRaw).toHaveBeenCalledTimes(2);
    expect((db.$queryRaw.mock.calls[1][0] as Prisma.Sql).text).toContain(
      'bff_revoke_session',
    );
  });

  it('rejects a zero global-revocation epoch acknowledgement', async () => {
    db.$queryRaw.mockResolvedValue([{ epoch: 0 }]);
    await expect(store.revokeAll(binding.userId)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it.each([
    {
      name: 'beginLogin',
      method: store.beginLogin.bind(store),
      args: [binding.userId, future()],
    },
    {
      name: 'probeAvailable',
      method: store.probeAvailable.bind(store),
      args: [],
    },
    {
      name: 'create',
      method: store.create.bind(store),
      args: ['attempt', binding, tokens, future(), future()],
    },
    { name: 'load', method: store.load.bind(store), args: [handle] },
    {
      name: 'claimRefresh',
      method: store.claimRefresh.bind(store),
      args: [handle, future()],
    },
    {
      name: 'finishRefresh',
      method: store.finishRefresh.bind(store),
      args: [
        {
          binding,
          credentials: tokens,
          attemptId: 'att',
          idleExpiresAt,
          absoluteExpiresAt,
        },
        tokens,
        future(),
      ],
    },
    {
      name: 'failRefresh',
      method: store.failRefresh.bind(store),
      args: [
        {
          binding,
          attemptId: 'att',
          credentials: tokens,
          idleExpiresAt,
          absoluteExpiresAt,
        },
      ],
    },
    { name: 'revoke', method: store.revoke.bind(store), args: [handle] },
    {
      name: 'revokeAll',
      method: store.revokeAll.bind(store),
      args: [binding.userId],
    },
  ])(
    'throws PendingMigrationException when schema is absent (method %s)',
    async ({ method, args }) => {
      db.$queryRaw.mockRejectedValue({
        code: '42883',
        message: 'function does not exist',
      });

      let threw = false;
      try {
        await method(...args);
      } catch (error) {
        threw = true;
        expect(error).toBeInstanceOf(PendingMigrationException);
        expect(error.status).toBe(503);
        expect(error.message).toContain(
          '20260906020000_durable_bff_sessions.sql',
        );
        expect(error.feature).toBe('Web session storage');
      }
      expect(threw).toBe(true);
    },
  );

  it('mutation proof: without requireAppliedSchema wrapper store.load leaks raw error', async () => {
    db.$queryRaw.mockRejectedValue({
      code: '42883',
      message: 'function does not exist',
    });
    let threw = false;
    try {
      await store.load(handle);
    } catch (error) {
      threw = true;
      expect(error).toBeInstanceOf(PendingMigrationException);
      expect(error.message).toContain(PENDING_MIGRATION.DURABLE_BFF_SESSIONS);
      expect(error.status).toBe(503);
    }
    expect(threw).toBe(true);
  });

  it('redacts unexpected storage failures and does not retry', async () => {
    db.$queryRaw.mockRejectedValue(
      new Error('provider-refresh-canary SQL input'),
    );
    await expect(store.load(handle)).rejects.toThrow(
      releaseAuthorityUnavailable().message,
    );
    expect(db.$queryRaw).toHaveBeenCalledTimes(1);
  });
});
