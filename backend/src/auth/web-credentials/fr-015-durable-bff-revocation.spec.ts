import { Prisma } from '@prisma/client';
import {
  BffSessionCrypto,
  type BffCredentialBinding,
} from '../bff-session-crypto.helper';
import { BffSessionStore } from '../bff-session.store';
import {
  BffRevocationError,
  revokeAllBffSessionsInTransaction,
  revokeBffSessionsForScope,
  revokeTenantBffSessionsInTransaction,
} from './bff-revocation.helper';

const USER = '11111111-1111-4111-8111-111111111111';
const TENANT = '44444444-4444-4444-8444-444444444444';
const sqlText = (call: unknown[]) => (call[0] as Prisma.Sql).sql;

describe('FR-015 revocation is a durable backend transition, never a cache flag', () => {
  it('revoke-all runs the durable bff_revoke_all routine (epoch bump) after probing it', async () => {
    const tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ installed: true }])
        .mockResolvedValueOnce([{ epoch: 4 }]),
    };
    await expect(
      revokeAllBffSessionsInTransaction(tx as never, USER),
    ).resolves.toBe('REVOKED');
    expect(sqlText(tx.$queryRaw.mock.calls[0])).toContain(
      "to_regprocedure('public.bff_revoke_all(uuid)')",
    );
    expect(sqlText(tx.$queryRaw.mock.calls[1])).toContain(
      'public.bff_revoke_all(',
    );
    expect((tx.$queryRaw.mock.calls[1][0] as Prisma.Sql).values).toEqual([
      USER,
    ]);
  });

  it('a revocation that did not acknowledge an epoch throws so the caller rolls back', async () => {
    // An EMPTY result is not a lost acknowledgement since beba6a996: the
    // routine is driven from bff_session_principals, so no row means the
    // principal never began a BFF login (NO_SESSIONS, asserted below).
    for (const bad of [
      [{ epoch: 0 }],
      [{ epoch: 1 }, { epoch: 2 }],
      [{ epoch: 'x' }],
    ]) {
      const tx = {
        $queryRaw: jest
          .fn()
          .mockResolvedValueOnce([{ installed: true }])
          .mockResolvedValueOnce(bad),
      };
      await expect(
        revokeAllBffSessionsInTransaction(tx as never, USER),
      ).rejects.toBeInstanceOf(BffRevocationError);
    }
  });

  it('a principal that never began a BFF login has no sessions and gets no principal row', async () => {
    const tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ installed: true }])
        .mockResolvedValueOnce([]),
    };
    await expect(
      revokeAllBffSessionsInTransaction(tx as never, USER),
    ).resolves.toBe('NO_SESSIONS');
    expect(sqlText(tx.$queryRaw.mock.calls[1])).toContain(
      'FROM public.bff_session_principals p',
    );
  });

  it('a database without the BFF schema reports NOT_INSTALLED and runs no routine', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValueOnce([{ installed: false }]),
    };
    await expect(
      revokeAllBffSessionsInTransaction(tx as never, USER),
    ).resolves.toBe('NOT_INSTALLED');
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('tenant-scoped revocation is terminal, erases ciphertext and spares other tenants', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValueOnce([{ installed: true }]),
      $executeRaw: jest.fn().mockResolvedValue(2),
    };
    await expect(
      revokeTenantBffSessionsInTransaction(tx as never, USER, TENANT),
    ).resolves.toBe('REVOKED');
    const statement = tx.$executeRaw.mock.calls[0][0] as Prisma.Sql;
    expect(statement.sql).toContain("state = 'REVOKED'");
    expect(statement.sql).toContain('credential_envelope = NULL');
    expect(statement.sql).toContain("scope = 'tenant' AND tenant_id =");
    expect(statement.sql).toContain("'REVOKED' FROM revoked");
    expect(statement.values).toEqual([USER, TENANT]);
  });

  it('the scope hook picks identity-wide or tenant revocation and needs raw access', async () => {
    await expect(revokeBffSessionsForScope({}, USER)).resolves.toBe(
      'NOT_INSTALLED',
    );
    const tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ installed: true }])
        .mockResolvedValueOnce([{ epoch: 1 }]),
      $executeRaw: jest.fn(),
    };
    await expect(revokeBffSessionsForScope(tx as never, USER)).resolves.toBe(
      'REVOKED',
    );
    expect(tx.$executeRaw).not.toHaveBeenCalled();
  });
});

describe('BP-SESSION-REVOKE-001 FR-015 NOT_PROVEN durable revocation', () => {
  /** Shared in-memory durable store: the two instances differ only in objects. */
  function sharedDb(
    binding: BffCredentialBinding,
    digest: string,
    env: string,
  ) {
    const st = {
      epoch: 1,
      row: { state: 'ACTIVE', principal_epoch: 1 },
    };
    const $queryRaw = jest.fn(async (q: Prisma.Sql) => {
      const text = q.sql;
      if (text.includes('to_regprocedure')) return [{ installed: true }];
      if (text.includes('bff_read_session')) {
        // epoch + state fence emulated here (the SQL routine is not executable in jest)
        if (
          q.values[0] !== digest ||
          st.row.state !== 'ACTIVE' ||
          st.row.principal_epoch !== st.epoch
        )
          return [];
        return [
          {
            id: binding.sessionId,
            user_id: binding.userId,
            scope: binding.scope,
            tenant_id: binding.tenantId,
            generation: binding.generation,
            handle_hash: digest,
            state: 'ACTIVE',
            credential_envelope: env,
            idle_expires_at: new Date(Date.now() + 60_000),
            absolute_expires_at: new Date(Date.now() + 120_000),
          },
        ];
      }
      if (text.includes('bff_revoke_all')) {
        st.epoch += 1;
        st.row.state = 'REVOKED';
        return [{ epoch: st.epoch }];
      }
      throw new Error(`unexpected sql ${text}`);
    });
    return { st, $queryRaw };
  }

  it('NOT_PROVEN BP-SESSION-REVOKE-001 FR-015: boundary only - a real BffSessionStore on instance B denies after instance A durable revoke-all; event poll, push registration and offline replay denial are not proven', async () => {
    const { UnauthorizedException } = await import('@nestjs/common');
    const { BffSessionAuthenticator } =
      await import('../bff-session-authenticator');
    const { revokeAllUserSessions } =
      await import('../session-tracking.helper');
    const { randomBytes } = await import('node:crypto');
    const keys = [
      { id: 'k1', handleKey: randomBytes(32), encryptionKey: randomBytes(32) },
    ];
    const binding: BffCredentialBinding = {
      sessionId: '10000000-0000-4000-8000-000000000001',
      userId: USER,
      scope: 'tenant',
      tenantId: TENANT,
      generation: 0,
    };
    const cryptoB = new BffSessionCrypto('k1', keys);
    const { handle, digest } = cryptoB.createHandle();
    const env = cryptoB.encrypt(
      { accessToken: 'a', refreshToken: 'r' },
      binding,
    );
    const { st, $queryRaw } = sharedDb(binding, digest, env);
    const instanceB = new BffSessionAuthenticator(
      new BffSessionStore({ $queryRaw } as never, cryptoB),
      {
        validateProviderAccessToken: jest.fn(async () => ({
          userId: USER,
          tenant_id: TENANT,
        })),
      } as never,
    );
    await expect(instanceB.authenticate(handle)).resolves.toMatchObject({
      userId: USER,
    });
    // Instance A revokes through the real durable path against the same db.
    const tx = {
      user_sessions: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn(),
      },
      $executeRaw: jest.fn().mockResolvedValue(1),
      $queryRaw,
    };
    await revokeAllUserSessions(tx as never, USER, { transactionClient: true });
    expect(st.epoch).toBe(2);
    await expect(instanceB.authenticate(handle)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    const lost = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ installed: true }])
        .mockResolvedValueOnce([{ epoch: 0 }]),
    };
    await expect(
      revokeAllBffSessionsInTransaction(lost as never, USER),
    ).rejects.toBeInstanceOf(BffRevocationError);
    const tenantTx = {
      $queryRaw: jest.fn().mockResolvedValueOnce([{ installed: true }]),
      $executeRaw: jest.fn().mockResolvedValue(2),
    };
    await revokeTenantBffSessionsInTransaction(tenantTx as never, USER, TENANT);
    const sql = (tenantTx.$executeRaw.mock.calls[0][0] as Prisma.Sql).sql;
    expect(sql).toContain("state = 'REVOKED'");
    expect(sql).toContain('credential_envelope = NULL');
  });
});
