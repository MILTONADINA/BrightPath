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
    jest.resetAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({
      tenant_id: 'tenant-A',
      organization_id: null,
    });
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

  it('binds an organization admin capability to its populated role-row organization', async () => {
    prisma.user_roles.findFirst.mockImplementation(({ where }) => {
      const roles = where.role.in as string[];
      return Promise.resolve(
        where.organization_id?.not === null && roles.includes('org_admin')
          ? { organization_id: 'school-org-admin' }
          : null,
      );
    });

    await expect(
      resolvePrincipalApprovalScope(prisma as unknown as PrismaService, 'u-1'),
    ).resolves.toEqual({
      tenantId: 'tenant-A',
      organizationId: 'school-org-admin',
      tenantWide: false,
    });

    const tenantQuery = prisma.user_roles.findFirst.mock.calls[0][0];
    const schoolQuery = prisma.user_roles.findFirst.mock.calls[1][0];
    expect(tenantQuery.where.role.in).not.toContain('org_admin');
    expect(schoolQuery.where.role.in).toContain('org_admin');
  });

  it('uses canonical profile scope for a qualifying legacy school grant', async () => {
    prisma.profiles.findUnique.mockResolvedValue({
      tenant_id: 'tenant-A',
      organization_id: 'school-profile',
    });
    prisma.user_roles.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'legacy-school-admin' });

    const scope = await resolvePrincipalApprovalScope(
      prisma as unknown as PrismaService,
      'u-1',
    );

    expect(scope).toEqual({
      tenantId: 'tenant-A',
      organizationId: 'school-profile',
      tenantWide: false,
    });
    expect(schoolScopeMissing(scope!)).toBe(false);
    expect(prisma.user_roles.findFirst).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({
        where: expect.objectContaining({
          user_id: 'u-1',
          tenant_id: 'tenant-A',
          organization_id: null,
          role: expect.objectContaining({
            in: expect.arrayContaining(['admin', 'school_admin']),
          }),
        }),
      }),
    );
  });

  it('does not turn profile scope into capability without a school grant', async () => {
    prisma.profiles.findUnique.mockResolvedValue({
      tenant_id: 'tenant-A',
      organization_id: 'school-profile',
    });
    prisma.user_roles.findFirst.mockResolvedValue(null);

    const scope = await resolvePrincipalApprovalScope(
      prisma as unknown as PrismaService,
      'u-1',
    );

    expect(scope).toEqual({
      tenantId: 'tenant-A',
      organizationId: null,
      tenantWide: false,
    });
    expect(schoolScopeMissing(scope!)).toBe(true);
  });

  it('keeps the organization from an explicit role row ahead of profile fallback', async () => {
    prisma.profiles.findUnique.mockResolvedValue({
      tenant_id: 'tenant-A',
      organization_id: 'school-profile-B',
    });
    prisma.user_roles.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ organization_id: 'school-role-A' })
      .mockResolvedValueOnce({ id: 'legacy-school-admin' });

    await expect(
      resolvePrincipalApprovalScope(prisma as unknown as PrismaService, 'u-1'),
    ).resolves.toEqual({
      tenantId: 'tenant-A',
      organizationId: 'school-role-A',
      tenantWide: false,
    });
  });
});
