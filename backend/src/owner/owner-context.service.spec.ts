import { ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { OwnerContextService } from './owner-context.service';
import { PrismaService } from '../prisma/prisma.service';

describe('OwnerContextService', () => {
  let service: OwnerContextService;
  const prisma = {
    org_users: { findMany: jest.fn() },
    profiles: { findFirst: jest.fn() },
    organizations: { findMany: jest.fn() },
    schools: { findFirst: jest.fn() },
    $queryRaw: jest.fn(),
  };
  const tenantId = 'tenant-jwt';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OwnerContextService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(OwnerContextService);
    jest.clearAllMocks();
    prisma.profiles.findFirst.mockResolvedValue({
      organization_id: null,
      tenant_id: tenantId,
    });
    prisma.org_users.findMany.mockResolvedValue([]);
    prisma.organizations.findMany.mockResolvedValue([]);
    prisma.$queryRaw.mockResolvedValue([]);
    prisma.schools.findFirst.mockResolvedValue(null);
  });

  it('returns all-null defaults without a user and makes no query', async () => {
    await expect(service.getOwnerContext('', tenantId)).resolves.toEqual({
      organization_id: null,
      organization_name: null,
      tenant_id: null,
      school_id: null,
    });
    expect(prisma.profiles.findFirst).not.toHaveBeenCalled();
  });

  it('filters memberships, organization details, and school by the JWT tenant', async () => {
    prisma.$queryRaw.mockResolvedValue([
      {
        id: 'org-owned-tagged',
        name: 'JWT Tenant Organization',
        tenant_id: tenantId,
      },
    ]);
    prisma.schools.findFirst.mockResolvedValue({ id: 'school-owned-tagged' });

    const result = await service.getOwnerContext('owner-1', tenantId);

    expect(prisma.profiles.findFirst).toHaveBeenCalledWith({
      where: { id: 'owner-1', tenant_id: tenantId },
      select: { organization_id: true, tenant_id: true },
    });
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    expect(prisma.org_users.findMany).not.toHaveBeenCalled();
    expect(prisma.organizations.findMany).not.toHaveBeenCalled();
    expect(prisma.schools.findFirst).toHaveBeenCalledWith({
      where: { organization_id: 'org-owned-tagged', tenant_id: tenantId },
      select: { id: true },
    });
    expect(result).toEqual({
      organization_id: 'org-owned-tagged',
      organization_name: 'JWT Tenant Organization',
      tenant_id: tenantId,
      school_id: 'school-owned-tagged',
    });
  });

  it('uses the canonical profile organization when several in-tenant memberships exist', async () => {
    prisma.profiles.findFirst.mockResolvedValue({
      organization_id: 'org-active',
      tenant_id: tenantId,
    });
    prisma.$queryRaw.mockResolvedValue([
      { id: 'org-secondary', name: 'Secondary', tenant_id: tenantId },
      { id: 'org-active', name: 'Active', tenant_id: tenantId },
    ]);

    const result = await service.getOwnerContext('owner-1', tenantId);

    expect(result.organization_id).toBe('org-active');
    expect(result.organization_name).toBe('Active');
  });

  it('rejects ambiguous in-tenant memberships without an active profile choice', async () => {
    prisma.$queryRaw.mockResolvedValue([
      { id: 'org-a', name: 'A', tenant_id: tenantId },
      { id: 'org-b', name: 'B', tenant_id: tenantId },
    ]);

    await expect(
      service.getOwnerContext('owner-1', tenantId),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.schools.findFirst).not.toHaveBeenCalled();
  });

  it('returns the JWT tenant with null organization when there is no membership', async () => {
    await expect(service.getOwnerContext('owner-1', tenantId)).resolves.toEqual(
      {
        organization_id: null,
        organization_name: null,
        tenant_id: tenantId,
        school_id: null,
      },
    );
  });

  it('returns all-null defaults when no profile belongs to the JWT tenant', async () => {
    prisma.profiles.findFirst.mockResolvedValue(null);
    await expect(service.getOwnerContext('owner-1', tenantId)).resolves.toEqual(
      {
        organization_id: null,
        organization_name: null,
        tenant_id: null,
        school_id: null,
      },
    );
    expect(prisma.org_users.findMany).not.toHaveBeenCalled();
  });

  it('returns all-null defaults when neither the JWT nor the profile carries a tenant', async () => {
    prisma.profiles.findFirst.mockResolvedValue({
      organization_id: 'org-1',
      tenant_id: null,
    });
    await expect(service.getOwnerContext('owner-1')).resolves.toEqual({
      organization_id: null,
      organization_name: null,
      tenant_id: null,
      school_id: null,
    });
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('preserves profile-tenant resolution for trusted internal callers', async () => {
    prisma.profiles.findFirst.mockResolvedValue({
      organization_id: 'org-profile',
      tenant_id: 'tenant-profile',
    });
    prisma.$queryRaw.mockResolvedValue([
      {
        id: 'org-profile',
        name: 'Profile Organization',
        tenant_id: 'tenant-profile',
      },
    ]);

    const result = await service.getOwnerContext('owner-1');

    expect(result.tenant_id).toBe('tenant-profile');
    expect(result.organization_id).toBe('org-profile');
  });

  it('INV-TRUTH-004 joins tenant scope before limiting membership candidates', async () => {
    const memberships = [
      ...Array.from({ length: 101 }, (_, index) => ({
        organization_id: `foreign-${index}`,
      })),
      { organization_id: 'valid-after-cap' },
    ];
    prisma.org_users.findMany.mockImplementation(async (args) =>
      memberships.slice(0, args.take),
    );
    prisma.organizations.findMany.mockImplementation(async (args) =>
      args.where.id.in.includes('valid-after-cap')
        ? [
            {
              id: 'valid-after-cap',
              name: 'Valid Organization',
              tenant_id: tenantId,
            },
          ]
        : [],
    );
    prisma.$queryRaw.mockResolvedValue([
      {
        id: 'valid-after-cap',
        name: 'Valid Organization',
        tenant_id: tenantId,
      },
    ]);

    const result = await service.getOwnerContext('owner-1', tenantId);

    expect(result.organization_id).toBe('valid-after-cap');
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
  });
});
