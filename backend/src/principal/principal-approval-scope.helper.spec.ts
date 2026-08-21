import { PrismaService } from '../prisma/prisma.service';
import {
  resolvePrincipalApprovalScope,
  schoolScopeMissing,
} from './principal-approval-scope.helper';

describe('resolvePrincipalApprovalScope', () => {
  const prisma = {
    profiles: { findUnique: jest.fn() },
    user_roles: { findFirst: jest.fn(), findMany: jest.fn() },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-A' });
  });

  it('INV-TRUTH-004: finds grants hidden beyond a 100-row role prefix', async () => {
    prisma.user_roles.findMany.mockResolvedValue(
      Array.from({ length: 100 }, () => ({
        role: 'principal',
        organization_id: 'school-prefix',
      })),
    );
    prisma.user_roles.findFirst.mockImplementation(({ where }) =>
      Promise.resolve(
        where.organization_id === null
          ? { id: 'global-owner' }
          : { organization_id: 'school-late' },
      ),
    );

    await expect(
      resolvePrincipalApprovalScope(prisma as unknown as PrismaService, 'u-1'),
    ).resolves.toEqual({
      tenantId: 'tenant-A',
      organizationId: 'school-late',
      tenantWide: true,
    });
  });

  it('preserves same-row tenant and organization scope for legitimate grants', async () => {
    prisma.user_roles.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ organization_id: 'school-A' });

    const scope = await resolvePrincipalApprovalScope(
      prisma as unknown as PrismaService,
      'u-1',
    );

    expect(scope).toEqual({
      tenantId: 'tenant-A',
      organizationId: 'school-A',
      tenantWide: false,
    });
    expect(schoolScopeMissing(scope!)).toBe(false);
    expect(prisma.user_roles.findFirst).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: expect.objectContaining({
          user_id: 'u-1',
          tenant_id: 'tenant-A',
          organization_id: null,
        }),
      }),
    );
    expect(prisma.user_roles.findFirst).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: expect.objectContaining({
          user_id: 'u-1',
          tenant_id: 'tenant-A',
          organization_id: { not: null },
        }),
      }),
    );
  });
});
