import { UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertTenantActive,
  FAIL_CLOSED_TENANT_STATUSES,
  RETAINED_LIFECYCLE_TENANT_STATUSES,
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
    }) as unknown as PrismaService;

  it('admits an active tenant', async () => {
    const prisma = prismaWith({ status: 'active', is_active: true });
    await expect(assertTenantActive(prisma, TENANT)).resolves.toEqual({
      tenantId: TENANT,
      lifecycle: 'active',
    });
  });

  it('admits a trial tenant — trial is live, not terminated', async () => {
    const prisma = prismaWith({ status: 'trial', is_active: true });
    await expect(assertTenantActive(prisma, TENANT)).resolves.toEqual({
      tenantId: TENANT,
      lifecycle: 'active',
    });
  });

  it('skips the lookup entirely for a platform admin with no tenant', async () => {
    const prisma = prismaWith(null);
    await expect(assertTenantActive(prisma, null)).resolves.toBeUndefined();
    expect(prisma.tenants.findUnique).not.toHaveBeenCalled();
  });

  it.each(FAIL_CLOSED_TENANT_STATUSES)(
    'REGRESSION: refuses authentication for a %s tenant',
    async (status) => {
      const prisma = prismaWith({ status, is_active: true });
      await expect(assertTenantActive(prisma, TENANT)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    },
  );

  // Feature 36 FR-023 / FR-010: a restricted or suspended tenant still
  // authenticates, but ONLY carrying its lifecycle state, so the
  // LifecycleBoundaryGuard denies every dependent operation and admits only a
  // retained path. The platform writes is_active=false with 'suspended'.
  it.each(RETAINED_LIFECYCLE_TENANT_STATUSES)(
    'authenticates a %s tenant only with its retained lifecycle state',
    async (status) => {
      const prisma = prismaWith({ status, is_active: false });
      await expect(assertTenantActive(prisma, TENANT)).resolves.toEqual({
        tenantId: TENANT,
        lifecycle: status,
      });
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
});
