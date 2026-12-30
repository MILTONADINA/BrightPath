/**
 * Feature 05 decision 5 (`features/feature-05-auth-ceremonies.md:646`: "users
 * end other sessions by changing the password or recovery"): a password
 * change by the signed-in user ends every OTHER session and keeps the one
 * that made it. Unit branches; the engine-level proof is the "P ..." cases of
 * web-ceremonies/fr-016-recovery-followups.pglite.repo-contract.test.ts.
 */
import { Prisma } from '@prisma/client';
import {
  bffSessionIdOf,
  BffSessionAuthenticator,
} from './bff-session-authenticator';
import { endAllProviderSessions } from './provider-session-revocation.helper';
import {
  ALL_SESSIONS_REVOKED_TOKEN,
  isSessionRevoked,
  keptSessionToken,
  revokeAllUserSessions,
} from './session-tracking.helper';
import {
  revokeBffSessionsForScope,
  revokeOtherBffSessionsInTransaction,
} from './web-credentials/bff-revocation.helper';

const USER = '11111111-1111-4111-8111-111111111111';
const KEEP = '22222222-2222-4222-8222-222222222222';
const BFF = '33333333-3333-4333-8333-333333333333';
const TENANT = '44444444-4444-4444-8444-444444444444';

function store(markerExists = false) {
  return {
    user_sessions: {
      updateMany: jest.fn(({ where }: { where: { session_token: unknown } }) =>
        Promise.resolve({
          count:
            markerExists && where.session_token === keptSessionToken(KEEP)
              ? 1
              : 0,
        }),
      ),
      create: jest.fn().mockResolvedValue({}),
    },
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: jest
      .fn()
      .mockImplementation((sql: Prisma.Sql) =>
        Promise.resolve(
          sql.sql.includes('to_regclass') || sql.sql.includes('to_regprocedure')
            ? [{ installed: true }]
            : [{ epoch: 2 }],
        ),
      ),
  };
}

describe('F05 decision 5: the session cutoff keeps the caller', () => {
  it('ends every other tracked row, writes the cutoff and the kept marker at one instant', async () => {
    const s = store();
    const now = new Date('2027-01-01T00:00:00Z');
    await revokeAllUserSessions(s as never, USER, {
      now,
      transactionClient: true,
      keep: { sessionToken: KEEP, bffSessionId: BFF },
    });
    expect(s.user_sessions.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          session_token: { notIn: [ALL_SESSIONS_REVOKED_TOKEN, KEEP] },
          is_active: true,
        }),
      }),
    );
    expect(s.user_sessions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        session_token: keptSessionToken(KEEP),
        tenant_id: null,
        is_active: false,
        ended_at: now,
      }),
    });
    // The caller's BFF session is kept; no epoch bump.
    const bffSql = s.$executeRaw.mock.calls
      .map((c) => (c[0] as Prisma.Sql).sql)
      .find((q) => q.includes('bff_sessions'));
    expect(bffSql).toContain('id <>');
    expect(
      s.$queryRaw.mock.calls.some((c) =>
        (c[0] as Prisma.Sql).sql.includes('bff_revoke_all'),
      ),
    ).toBe(false);
  });

  it('refreshes an existing kept marker instead of creating a second one', async () => {
    const s = store(true);
    await revokeAllUserSessions(s as never, USER, {
      transactionClient: true,
      keep: { sessionToken: KEEP, bffSessionId: null },
    });
    const created = s.user_sessions.create.mock.calls.map(
      (c) => (c[0] as { data: { session_token: string } }).data.session_token,
    );
    expect(created).toEqual([ALL_SESSIONS_REVOKED_TOKEN]);
  });

  it('the kept marker starts with the logout-all sentinel, so device lists hide it', () => {
    expect(keptSessionToken(KEEP).startsWith(ALL_SESSIONS_REVOKED_TOKEN)).toBe(
      true,
    );
    expect(keptSessionToken(KEEP)).not.toBe(ALL_SESSIONS_REVOKED_TOKEN);
  });

  const at = new Date('2027-01-01T00:00:00Z');
  const rows = (keptAt: Date | null) => ({
    user_sessions: {
      findMany: jest.fn().mockResolvedValue([
        {
          session_token: ALL_SESSIONS_REVOKED_TOKEN,
          is_active: false,
          ended_at: at,
        },
        ...(keptAt
          ? [
              {
                session_token: keptSessionToken(KEEP),
                is_active: false,
                ended_at: keptAt,
              },
            ]
          : []),
      ]),
    },
  });
  const before = at.getTime() / 1000 - 600;

  it('the kept session survives the cutoff written with it', async () => {
    const db = rows(at);
    await expect(
      isSessionRevoked(db as never, USER, KEEP, before, TENANT),
    ).resolves.toBe(false);
    const where = db.user_sessions.findMany.mock.calls[0][0].where;
    expect(JSON.stringify(where)).toContain(keptSessionToken(KEEP));
  });

  it('a cutoff written at another instant still ends the kept session', async () => {
    await expect(
      isSessionRevoked(
        rows(new Date(at.getTime() - 1000)) as never,
        USER,
        KEEP,
        before,
        null,
      ),
    ).resolves.toBe(true);
  });

  it('another older session is refused although a kept marker exists', async () => {
    await expect(
      isSessionRevoked(rows(at) as never, USER, 'other-session', before, null),
    ).resolves.toBe(true);
  });
});

describe('F05 decision 5: BFF and provider halves keep the caller', () => {
  it('revokes the other BFF sessions in the tenant scope', async () => {
    const s = store();
    await expect(
      revokeOtherBffSessionsInTransaction(s as never, USER, BFF, TENANT),
    ).resolves.toBe('REVOKED');
    const sql = s.$executeRaw.mock.calls[0][0] as Prisma.Sql;
    expect(sql.values).toEqual([USER, BFF, TENANT, TENANT]);
  });

  it('is NOT_INSTALLED where the BFF tables are absent', async () => {
    const s = store();
    s.$queryRaw.mockResolvedValue([{ installed: false }]);
    await expect(
      revokeOtherBffSessionsInTransaction(s as never, USER, BFF),
    ).resolves.toBe('NOT_INSTALLED');
    expect(s.$executeRaw).not.toHaveBeenCalled();
  });

  it('routes a kept BFF session through the per-session revocation', async () => {
    const s = store();
    await expect(
      revokeBffSessionsForScope(s as never, USER, undefined, BFF),
    ).resolves.toBe('REVOKED');
    const sql = s.$executeRaw.mock.calls[0][0] as Prisma.Sql;
    expect(sql.values).toEqual([USER, BFF, null, null]);
  });

  it('the provider delete spares only the kept provider session', async () => {
    const db = { $executeRaw: jest.fn().mockResolvedValue(2) };
    await endAllProviderSessions(db as never, USER, KEEP);
    const sql = db.$executeRaw.mock.calls[0][0] as Prisma.Sql;
    expect(sql.sql).toContain('AND id <>');
    expect(sql.values).toEqual([USER, KEEP]);
  });

  it('the BFF intake names the caller BFF session; a bearer principal has none', async () => {
    const material = {
      credentials: { accessToken: 'access' },
      binding: {
        sessionId: BFF,
        userId: USER,
        tenantId: TENANT,
        scope: 'tenant',
        generation: 1,
      },
    };
    const principal = { userId: USER, tenant_id: TENANT, sessionId: KEEP };
    const authenticator = new BffSessionAuthenticator(
      { load: jest.fn().mockResolvedValue(material) } as never,
      {
        validateProviderAccessToken: jest.fn().mockResolvedValue(principal),
      } as never,
    );
    const returned = await authenticator.authenticate('handle');
    expect(bffSessionIdOf(returned)).toBe(BFF);
    expect(bffSessionIdOf({ ...principal })).toBeNull();
    expect(bffSessionIdOf(null)).toBeNull();
    expect(bffSessionIdOf('text')).toBeNull();
  });
});
