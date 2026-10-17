import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveStaffProvisioningContext } from './staff-provisioning-context.helper';

/**
 * INV-TENANCY-002 — POST /staff accepts a client-supplied `organizationId` and
 * writes a staff row, a profile and a `user_roles` row scoped to it. The
 * organization used to be validated against the TENANT only, while the
 * capability to grant that staff member's role was read from role rows whose
 * own school had been discarded — so the caller's school and the write's school
 * never met.
 */
const SCHOOL_A = '11111111-1111-4111-8111-111111111111';
const SCHOOL_B = '22222222-2222-4222-8222-222222222222';

describe('resolveStaffProvisioningContext (INV-TENANCY-002)', () => {
  const prisma = {
    profiles: { findUnique: jest.fn() },
    organizations: { findFirst: jest.fn() },
    user_roles: { findMany: jest.fn() },
  };
  const service = prisma as unknown as PrismaService;

  beforeEach(() => {
    prisma.profiles.findUnique.mockReset();
    prisma.organizations.findFirst.mockReset();
    prisma.user_roles.findMany.mockReset();
  });

  it('REFUSES a school-B organization requested by a school-A admin', async () => {
    prisma.organizations.findFirst.mockResolvedValue({ id: SCHOOL_B });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: SCHOOL_A },
    ]);

    await expect(
      resolveStaffProvisioningContext(
        service,
        'creator-1',
        'tenant-1',
        SCHOOL_B,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows the caller own school', async () => {
    prisma.organizations.findFirst.mockResolvedValue({ id: SCHOOL_A });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: SCHOOL_A },
    ]);

    await expect(
      resolveStaffProvisioningContext(
        service,
        'creator-1',
        'tenant-1',
        SCHOOL_A,
      ),
    ).resolves.toEqual({ tenantId: 'tenant-1', organizationId: SCHOOL_A });
  });

  it('leaves a tenant-wide creator able to provision any school of the tenant', async () => {
    prisma.organizations.findFirst.mockResolvedValue({ id: SCHOOL_B });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);

    await expect(
      resolveStaffProvisioningContext(
        service,
        'creator-1',
        'tenant-1',
        SCHOOL_B,
      ),
    ).resolves.toEqual({ tenantId: 'tenant-1', organizationId: SCHOOL_B });
  });

  it('still rejects an organization outside the tenant before any scope check', async () => {
    prisma.organizations.findFirst.mockResolvedValue(null);

    await expect(
      resolveStaffProvisioningContext(
        service,
        'creator-1',
        'tenant-1',
        SCHOOL_B,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });

  it('checks the school it fell back to from the creator profile as well', async () => {
    prisma.profiles.findUnique.mockResolvedValue({
      tenant_id: 'tenant-1',
      organization_id: SCHOOL_B,
      school_id: null,
    });
    prisma.organizations.findFirst.mockResolvedValue({ id: SCHOOL_B });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: SCHOOL_A },
    ]);

    await expect(
      resolveStaffProvisioningContext(
        service,
        'creator-1',
        'tenant-1',
        undefined,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
