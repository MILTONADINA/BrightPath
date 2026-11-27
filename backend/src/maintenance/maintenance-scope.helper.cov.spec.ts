import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { resolveMaintenanceOrganizationId } from './maintenance-scope.helper';

describe('resolveMaintenanceOrganizationId', () => {
  const prisma = {
    organizations: { findFirst: jest.fn(), findMany: jest.fn() },
  };

  it('refuses a requested school that is missing or outside the caller scope', async () => {
    prisma.organizations.findFirst.mockResolvedValueOnce(null);
    const ctx = {
      tenantId: 'tenant-1',
      scope: { tenantWide: false, organizationIds: ['org-1'] },
    };
    await expect(
      resolveMaintenanceOrganizationId(prisma as never, ctx, 'org-missing'),
    ).rejects.toBeInstanceOf(NotFoundException);
    prisma.organizations.findFirst.mockResolvedValueOnce({ id: 'org-2' });
    await expect(
      resolveMaintenanceOrganizationId(prisma as never, ctx, 'org-2'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('uses the only school on a non-tenant-wide scope when none was requested', async () => {
    const ctx = {
      tenantId: 'tenant-1',
      scope: { tenantWide: false, organizationIds: ['org-1'] },
    };
    await expect(
      resolveMaintenanceOrganizationId(prisma as never, ctx),
    ).resolves.toBe('org-1');
  });
});
