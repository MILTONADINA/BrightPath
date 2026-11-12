import { Prisma } from '@prisma/client';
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
