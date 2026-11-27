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
      Array.from({ length: 101 }, (_, index) => ({
        organization_id: index === 100 ? 'school-late' : 'school-prefix',
      })),
    );
    prisma.user_roles.findFirst.mockResolvedValue({ id: 'global-owner' });

    await expect(
      resolvePrincipalApprovalScope(prisma as unknown as PrismaService, 'u-1'),
    ).resolves.toEqual({
      tenantId: 'tenant-A',
      organizationIds: ['school-prefix', 'school-late'],
      tenantWide: true,
    });
    expect(prisma.user_roles.findMany.mock.calls[0][0]).not.toHaveProperty(
      'take',
    );
  });

  it('preserves same-row tenant and organization scope for legitimate grants', async () => {
    prisma.user_roles.findFirst.mockResolvedValue(null);
    prisma.user_roles.findMany.mockResolvedValue([
      { organization_id: 'school-A' },
    ]);

    const scope = await resolvePrincipalApprovalScope(
      prisma as unknown as PrismaService,
      'u-1',
    );

    expect(scope).toEqual({
      tenantId: 'tenant-A',
      organizationIds: ['school-A'],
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
    expect(prisma.user_roles.findMany).toHaveBeenCalledWith(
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
    prisma.user_roles.findFirst.mockResolvedValue(null);
    prisma.user_roles.findMany.mockResolvedValue([
      { organization_id: 'school-org-admin' },
    ]);

    await expect(
      resolvePrincipalApprovalScope(prisma as unknown as PrismaService, 'u-1'),
    ).resolves.toEqual({
      tenantId: 'tenant-A',
      organizationIds: ['school-org-admin'],
      tenantWide: false,
    });

    const tenantQuery = prisma.user_roles.findFirst.mock.calls[0][0];
    const schoolQuery = prisma.user_roles.findMany.mock.calls[0][0];
    expect(tenantQuery.where.role.in).toContain('org_admin');
    expect(schoolQuery.where.role.in).toContain('org_admin');
  });

  it('treats a qualifying null-organization leadership grant as tenant-wide', async () => {
    prisma.profiles.findUnique.mockResolvedValue({
      tenant_id: 'tenant-A',
      organization_id: 'school-profile',
    });
    prisma.user_roles.findFirst.mockResolvedValue({
      id: 'tenant-wide-school-admin',
    });
    prisma.user_roles.findMany.mockResolvedValue([]);

    const scope = await resolvePrincipalApprovalScope(
      prisma as unknown as PrismaService,
      'u-1',
    );

    expect(scope).toEqual({
      tenantId: 'tenant-A',
      organizationIds: [],
      tenantWide: true,
    });
    expect(schoolScopeMissing(scope!)).toBe(false);
    expect(prisma.user_roles.findFirst).toHaveBeenNthCalledWith(
      1,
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
    prisma.user_roles.findMany.mockResolvedValue([]);

    const scope = await resolvePrincipalApprovalScope(
      prisma as unknown as PrismaService,
      'u-1',
    );

    expect(scope).toEqual({
      tenantId: 'tenant-A',
      organizationIds: [],
      tenantWide: false,
    });
    expect(schoolScopeMissing(scope!)).toBe(true);
  });

  it('retains explicit school rows alongside tenant-wide authority', async () => {
    prisma.profiles.findUnique.mockResolvedValue({
      tenant_id: 'tenant-A',
      organization_id: 'school-profile-B',
    });
    prisma.user_roles.findFirst.mockResolvedValue({
      id: 'tenant-wide-school-admin',
    });
    prisma.user_roles.findMany.mockResolvedValue([
      { organization_id: 'school-role-A' },
    ]);

    await expect(
      resolvePrincipalApprovalScope(prisma as unknown as PrismaService, 'u-1'),
    ).resolves.toEqual({
      tenantId: 'tenant-A',
      organizationIds: ['school-role-A'],
      tenantWide: true,
    });
  });

  it('retains every qualifying populated school grant', async () => {
    prisma.user_roles.findFirst.mockResolvedValue(null);
    prisma.user_roles.findMany.mockResolvedValue([
      { organization_id: 'school-B' },
      { organization_id: 'school-A' },
      { organization_id: 'school-B' },
    ]);

    await expect(
      resolvePrincipalApprovalScope(prisma as unknown as PrismaService, 'u-1'),
    ).resolves.toEqual({
      tenantId: 'tenant-A',
      organizationIds: ['school-B', 'school-A'],
      tenantWide: false,
    });
  });
});
