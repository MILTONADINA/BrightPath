import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { FinanceOrgMgmtService } from './finance-org-mgmt.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';
const TENANT_WIDE = { tenantWide: true, organizationIds: [] };

describe('FinanceOrgMgmtService', () => {
  let service: FinanceOrgMgmtService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      $queryRaw: jest.fn().mockResolvedValue([{ locked: true }]),
      $executeRaw: jest.fn().mockResolvedValue(1),
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      organizations: {
        findFirst: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      organization_institutions: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'oi-1' }),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      tenants: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn().mockResolvedValue({ id: 't-1' }),
      },
    };
    prisma.$transaction = jest.fn((fn: (tx: unknown) => unknown) => fn(prisma));
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceOrgMgmtService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FinanceOrgMgmtService);
  });

  afterEach(() => jest.clearAllMocks());

  it('getBillingContact maps principal_name/email/phone, tenant-scoped', async () => {
    prisma.organizations.findFirst.mockResolvedValueOnce({
      name: 'Org',
      email: 'b@x.com',
      phone: '0700',
      principal_name: 'Jane',
    });
    expect(await service.getBillingContact(U, 'o-1', TENANT_WIDE)).toEqual({
      name: 'Jane',
      email: 'b@x.com',
      phone: '0700',
    });
    expect(prisma.organizations.findFirst.mock.calls[0][0].where).toEqual({
      id: 'o-1',
      tenant_id: T,
    });
  });

  it('getBillingContact falls back to org name + returns null when absent', async () => {
    prisma.organizations.findFirst.mockResolvedValueOnce({
      name: 'Org',
      email: null,
      phone: null,
      principal_name: null,
    });
    expect(await service.getBillingContact(U, 'o-1', TENANT_WIDE)).toEqual({
      name: 'Org',
      email: '',
      phone: undefined,
    });
    prisma.organizations.findFirst.mockResolvedValueOnce(null);
    expect(await service.getBillingContact(U, 'o-x', TENANT_WIDE)).toBeNull();
  });

  it('setBillingContact persists + 404s when not in tenant', async () => {
    await service.setBillingContact(
      U,
      'o-1',
      { name: 'Jane', email: 'b@x.com', phone: '0700' },
      TENANT_WIDE,
    );
    expect(prisma.organizations.updateMany.mock.calls[0][0]).toMatchObject({
      where: { id: 'o-1', tenant_id: T },
      data: { principal_name: 'Jane', email: 'b@x.com', phone: '0700' },
    });
    prisma.organizations.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      service.setBillingContact(
        U,
        'o-x',
        { name: 'a', email: 'a@x.com' },
        TENANT_WIDE,
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('availableTenants excludes already-linked tenants', async () => {
    prisma.organization_institutions.findMany.mockResolvedValueOnce([
      { tenant_id: 'linked-1' },
    ]);
    await service.availableTenants('o-1');
    expect(prisma.tenants.findMany.mock.calls[0][0].where).toEqual({
      id: { notIn: ['linked-1'] },
    });
  });

  it('availableTenants uses no filter when nothing is linked', async () => {
    await service.availableTenants('o-1');
    expect(prisma.tenants.findMany.mock.calls[0][0].where).toEqual({});
  });

  it('INV-TRUTH-004 exhausts linked-tenant pages before the availability query', async () => {
    const firstPage = Array.from({ length: 5000 }, (_, index) => ({
      id: `link-${index}`,
      tenant_id: `linked-${index}`,
    }));
    prisma.organization_institutions.findMany.mockImplementation(
      async (args: any) => {
        if (args.orderBy?.id !== 'asc') return firstPage;
        return args.cursor
          ? [{ id: 'late-link', tenant_id: 'linked-after-cap' }]
          : firstPage;
      },
    );
    prisma.tenants.findMany.mockImplementation(async (args: any) =>
      args.where.id?.notIn?.includes('linked-after-cap')
        ? []
        : [{ id: 'linked-after-cap', name: 'Already linked' }],
    );

    const result = await service.availableTenants('o-1');

    expect(result).toEqual([]);
    expect(prisma.tenants.findMany.mock.calls[0][0].where.id.notIn).toContain(
      'linked-after-cap',
    );
  });

  it('listInstitutions returns active links with tenant name + assigned_at', async () => {
    const joined = new Date('2026-01-02T00:00:00.000Z');
    prisma.organization_institutions.findMany.mockResolvedValueOnce([
      {
        id: 'oi-1',
        organization_id: 'o-1',
        tenant_id: 't-1',
        joined_at: joined,
      },
    ]);
    prisma.tenants.findMany.mockResolvedValueOnce([
      { id: 't-1', name: 'Acme School' },
    ]);

    const result = await service.listInstitutions('o-1');

    expect(
      prisma.organization_institutions.findMany.mock.calls[0][0].where,
    ).toEqual({ organization_id: 'o-1', is_active: true });
    expect(result).toEqual([
      {
        id: 'oi-1',
        organization_id: 'o-1',
        tenant_id: 't-1',
        tenant_name: 'Acme School',
        assigned_at: joined.toISOString(),
      },
    ]);
  });

  it('addInstitution links a tenant, rejecting unknown + duplicate links', async () => {
    const res = await service.addInstitution('o-1', { tenantId: 't-1' });
    expect(res).toEqual({ id: 'oi-1' });
    expect(prisma.$executeRaw).toHaveBeenCalled();
    expect(
      prisma.organization_institutions.create.mock.calls[0][0].data,
    ).toEqual({
      organization_id: 'o-1',
      tenant_id: 't-1',
      institution_type: null,
    });

    prisma.tenants.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.addInstitution('o-1', { tenantId: 't-x' }),
    ).rejects.toThrow(NotFoundException);

    prisma.organization_institutions.findFirst.mockResolvedValueOnce({
      id: 'dup',
    });
    await expect(
      service.addInstitution('o-1', { tenantId: 't-1' }),
    ).rejects.toThrow(ConflictException);
  });

  it('removeInstitution deletes the link + 404s when absent', async () => {
    expect(await service.removeInstitution('o-1', 't-1')).toEqual({
      success: true,
    });
    prisma.organization_institutions.deleteMany.mockResolvedValueOnce({
      count: 0,
    });
    await expect(service.removeInstitution('o-1', 't-x')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('billing-contact guards without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    expect(await service.getBillingContact(U, 'o-1', TENANT_WIDE)).toBeNull();
    await expect(
      service.setBillingContact(
        U,
        'o-1',
        { name: 'a', email: 'a@x.com' },
        TENANT_WIDE,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('denies cross-school billing-contact reads and writes before DB access', async () => {
    const schoolA = { tenantWide: false, organizationIds: ['school-a'] };

    await expect(
      service.getBillingContact(U, 'school-b', schoolA),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      service.setBillingContact(
        U,
        'school-b',
        { name: 'B', email: 'b@example.test' },
        schoolA,
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    expect(prisma.organizations.updateMany).not.toHaveBeenCalled();
  });

  it('preserves same-school billing-contact access', async () => {
    prisma.organizations.findFirst.mockResolvedValue({
      name: 'School A',
      email: 'a@example.test',
      phone: null,
      principal_name: null,
    });
    await expect(
      service.getBillingContact(U, 'school-a', {
        tenantWide: false,
        organizationIds: ['school-a'],
      }),
    ).resolves.toMatchObject({ name: 'School A', email: 'a@example.test' });
  });
});
