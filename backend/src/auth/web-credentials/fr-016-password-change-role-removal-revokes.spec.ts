import { UnauthorizedException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  endAssuranceAfterPasswordChange,
  endTenantAssuranceInTransaction,
} from '../../security/factor-removal-revocation.helper';
import { assertTenantActive } from '../tenant-active.guard';

const USER = '11111111-1111-4111-8111-111111111111';
const TENANT = '44444444-4444-4444-8444-444444444444';

function fakeTx() {
  const tx = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
    },
    session_elevations: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    user_sessions: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      create: jest.fn().mockResolvedValue({}),
    },
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: jest.fn().mockImplementation((sql: Prisma.Sql) => {
      const text = sql.sql ?? String(sql);
      if (text.includes('to_regprocedure') || text.includes('to_regclass'))
        return Promise.resolve([{ installed: true }]);
      return Promise.resolve([{ epoch: 4 }]);
    }),
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn((work: (t: typeof tx) => unknown) => work(tx)),
  };
  return { prisma, tx };
}

const sqlOf = (mock: jest.Mock) =>
  mock.mock.calls.map((c) => (c[0] as Prisma.Sql).sql ?? String(c[0]));

describe('FR-016 password change, role removal and tenant suspension revoke or fence sessions at the configured scope', () => {
  it('password change ends every elevation and every device and BFF session of the identity', async () => {
    const { prisma, tx } = fakeTx();
    await endAssuranceAfterPasswordChange(prisma as never, USER);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.session_elevations.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, user_id: USER, revoked_at: null },
      }),
    );
    // Identity-wide device revocation: one updateMany without a tenant filter.
    expect(
      tx.user_sessions.updateMany.mock.calls.some(
        (c) => c[0].where.user_id === USER && c[0].where.tenant_id === undefined,
      ),
    ).toBe(true);
    expect(sqlOf(tx.$queryRaw).some((s) => s.includes('bff_revoke_all('))).toBe(
      true,
    );
  });

  it('role removal revokes only the tenant scope: that tenant’s elevations, device and BFF sessions', async () => {
    const { tx } = fakeTx();
    await endTenantAssuranceInTransaction(tx as never, {
      userId: USER,
      tenantId: TENANT,
    });
    expect(tx.session_elevations.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, user_id: USER, revoked_at: null },
      }),
    );
    for (const call of tx.user_sessions.updateMany.mock.calls) {
      if (call[0].where.session_token?.not) {
        expect(call[0].where.tenant_id).toBe(TENANT);
      }
    }
    const bff = sqlOf(tx.$executeRaw).find((s) => s.includes('public.bff_sessions'));
    expect(bff).toContain("scope = 'tenant' AND tenant_id =");
    expect(sqlOf(tx.$queryRaw).some((s) => s.includes('bff_revoke_all('))).toBe(
      false,
    );
  });

  it('revocation narrows access without deleting principal history', async () => {
    const { prisma, tx } = fakeTx();
    await endAssuranceAfterPasswordChange(prisma as never, USER);
    const statements = [...sqlOf(tx.$executeRaw), ...sqlOf(tx.$queryRaw)];
    expect(statements.some((s) => /\bDELETE\s+FROM\b/i.test(s))).toBe(false);
    expect(
      (tx.user_sessions as Record<string, unknown>).deleteMany,
    ).toBeUndefined();
  });

  it('a suspended tenant is fenced at the next authentication boundary for both channels', async () => {
    const prisma = {
      tenants: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ status: 'suspended', is_active: true }),
      },
    };
    await expect(
      assertTenantActive(prisma as never, TENANT),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
