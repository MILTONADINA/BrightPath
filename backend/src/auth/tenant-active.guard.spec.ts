import { UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertTenantActive,
  assertTenantNotRestricted,
  INACTIVE_TENANT_STATUSES,
} from './tenant-active.guard';

/**
 * The platform's "remove this school" button used to call
 * prisma.tenants.delete(). 325 tables cascade from tenants(id), so that erased
 * an entire school in one statement. It became a reversible flip of
 * status/is_active — but nothing in the codebase read either column, so
 * terminating a tenant answered 200 while every account in it kept
 * authenticating and reading and writing all of its data.
 *
 * The hard delete at least revoked access as a side effect
 * (profiles_tenant_id_fkey ON DELETE CASCADE). This guard is what replaces it.
 */
describe('assertTenantActive', () => {
  const TENANT = 'tenant-1';

  const prismaWith = (tenant: unknown) =>
    ({
      tenants: { findUnique: jest.fn().mockResolvedValue(tenant) },
      // No restriction transition on record unless a case says otherwise.
      tenant_restriction_transitions: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    }) as unknown as PrismaService;

  it('admits an active tenant', async () => {
    const prisma = prismaWith({ status: 'active', is_active: true });
    await expect(assertTenantActive(prisma, TENANT)).resolves.toBeUndefined();
  });

  it('admits a trial tenant — trial is live, not terminated', async () => {
    const prisma = prismaWith({ status: 'trial', is_active: true });
    await expect(assertTenantActive(prisma, TENANT)).resolves.toBeUndefined();
  });

  it('skips the lookup entirely for a platform admin with no tenant', async () => {
    const prisma = prismaWith(null);
    await expect(assertTenantActive(prisma, null)).resolves.toBeUndefined();
    expect(prisma.tenants.findUnique).not.toHaveBeenCalled();
  });

  it.each(INACTIVE_TENANT_STATUSES)(
    'REGRESSION: refuses authentication for a %s tenant',
    async (status) => {
      const prisma = prismaWith({ status, is_active: true });
      await expect(assertTenantActive(prisma, TENANT)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    },
  );

  it('REGRESSION: refuses when is_active is false even if status still reads active', async () => {
    // The decommission write sets BOTH; a partial write must still be refused.
    const prisma = prismaWith({ status: 'active', is_active: false });
    await expect(assertTenantActive(prisma, TENANT)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('matches the status case-insensitively', async () => {
    const prisma = prismaWith({ status: 'DECOMMISSIONED', is_active: true });
    await expect(assertTenantActive(prisma, TENANT)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('FAILS CLOSED when the tenant row has vanished', async () => {
    // A tenant_id pointing at nothing is not a reason to wave the caller
    // through — it is a reason to stop.
    const prisma = prismaWith(null);
    await expect(assertTenantActive(prisma, TENANT)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('does not name the tenant state in the message shown to the caller', async () => {
    const prisma = prismaWith({ status: 'decommissioned', is_active: false });
    await expect(assertTenantActive(prisma, TENANT)).rejects.toThrow(
      /no longer active/i,
    );
  });

  // feature-36 FR-022 (BP-TENANT-RESTRICT-001): the restriction boundary.
  const restrictedState = (
    latest: { operation: string; effective_at?: Date } | null,
  ) => {
    const findFirst = jest.fn().mockResolvedValue(latest);
    const prisma = {
      tenants: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ status: 'active', is_active: true }),
      },
      tenant_restriction_transitions: { findFirst },
    } as unknown as PrismaService;
    return { prisma, findFirst };
  };

  it('FR-023: a restricted tenant still authenticates; the boundary guard stops dependent operations', async () => {
    const { prisma } = restrictedState({ operation: 'tenant.restrict' });
    await expect(assertTenantActive(prisma, TENANT)).resolves.toBeUndefined();
  });

  it('FR-023: an impersonated effective tenant is refused while restricted', async () => {
    const { prisma } = restrictedState({ operation: 'tenant.restrict' });
    await expect(
      assertTenantNotRestricted(prisma, TENANT, new Date()),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('FR-022: admits authentication again once the restriction is lifted', async () => {
    const { prisma } = restrictedState({ operation: 'tenant.restrict.lift' });
    await expect(assertTenantActive(prisma, TENANT)).resolves.toBeUndefined();
    await expect(
      assertTenantNotRestricted(prisma, TENANT, new Date()),
    ).resolves.toBeUndefined();
  });

  it('FR-022: reads only transitions whose explicit effective time has passed', async () => {
    const { prisma, findFirst } = restrictedState(null);
    await assertTenantNotRestricted(prisma, TENANT, new Date());
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          effective_at: { lte: expect.any(Date) },
        },
        orderBy: { version: 'desc' },
      }),
    );
  });
});
