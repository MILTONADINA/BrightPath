import { UnauthorizedException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  endAssuranceAfterPasswordChange,
  endTenantAssuranceInTransaction,
} from '../../security/factor-removal-revocation.helper';
import { assertTenantActive } from '../tenant-active.guard';
import {
  evaluateLifecycleBoundary,
  resolveBoundaryPrincipal,
} from '../../tenancy-lifecycle/lifecycle-boundary.helper';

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
        (c) =>
          c[0].where.user_id === USER && c[0].where.tenant_id === undefined,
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
    const bff = sqlOf(tx.$executeRaw).find((s) =>
      s.includes('public.bff_sessions'),
    );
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

  // Feature 36 FR-023 / FR-010: a suspended tenant authenticates WITH its
  // lifecycle state so retained paths (export, dispute, safety, recovery) stay
  // reachable; the global LifecycleBoundaryGuard then fences every dependent
  // operation. FR-016 "revoke or fence" is met by that fence. Terminal states
  // still refuse authentication outright.
  it('a suspended tenant is fenced at the next authentication boundary for both channels', async () => {
    const tenantRow = (status: string, is_active: boolean | null) => ({
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ status, is_active }),
      },
    });
    await expect(
      assertTenantActive(tenantRow('suspended', false) as never, TENANT),
    ).resolves.toEqual({ tenantId: TENANT, lifecycle: 'suspended' });

    // Both channels reach the boundary guard as an attached principal: the BFF
    // intake (cookie) and the bearer strategy each stamp tenant_lifecycle, and
    // an attached principal without it is re-read from the tenant row.
    const channels = [
      { sub: USER, tenant_id: TENANT, tenant_lifecycle: 'suspended' as const },
      { sub: USER, tenant_id: TENANT },
    ];
    for (const user of channels) {
      const principal = await resolveBoundaryPrincipal(
        tenantRow('suspended', false) as never,
        { user },
      );
      expect(principal).toEqual({
        userId: USER,
        tenantId: TENANT,
        lifecycle: 'suspended',
      });
      const state = {
        tenantLifecycle: principal!.lifecycle,
        restrictions: [],
        suspensions: [],
        cancellation: null,
      };
      const now = new Date();
      expect(evaluateLifecycleBoundary(state, {}, now, TENANT)).toMatchObject({
        verdict: 'deny',
      });
      expect(
        evaluateLifecycleBoundary(
          state,
          { operationId: 'GRADES_PUBLISH' },
          now,
          TENANT,
        ),
      ).toMatchObject({ verdict: 'deny' });
    }

    for (const status of ['decommissioned', 'cancelled', 'terminated']) {
      await expect(
        assertTenantActive(tenantRow(status, true) as never, TENANT),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    }
  });
});
