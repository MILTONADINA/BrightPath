import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { FinanceHouseholdsService } from './finance-households.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';
const row = {
  id: 'h-1',
  tenant_id: T,
  name: 'Smith',
  primary_address: '1 St',
  primary_phone: '0700',
  billing_email: 'a@x.com',
  created_at: null,
};
const SCHOOL_A = {
  tenantWide: false,
  organizationIds: ['school-a'],
} as const;
const TENANT_WIDE = { tenantWide: true, organizationIds: [] } as const;

describe('FinanceHouseholdsService', () => {
  let service: FinanceHouseholdsService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    households: {
      create: jest.Mock;
      updateMany: jest.Mock;
      findFirst: jest.Mock;
    };
    $queryRaw: jest.Mock;
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      households: {
        create: jest.fn().mockResolvedValue(row),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue(row),
      },
      $queryRaw: jest.fn(),
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation(
      (callback: (tx: unknown) => unknown) => callback(prisma),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceHouseholdsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FinanceHouseholdsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('list maps DB columns to the portal Household shape', async () => {
    prisma.$queryRaw
      .mockResolvedValueOnce([row])
      .mockResolvedValueOnce([{ total: 1n }]);
    const res = await service.list(U, {}, SCHOOL_A);
    expect(res.data[0]).toEqual({
      id: 'h-1',
      tenant_id: T,
      name: 'Smith',
      primary_contact_name: null,
      primary_contact_phone: '0700',
      primary_contact_email: 'a@x.com',
      address: '1 St',
      created_at: null,
    });
    const pageSql = prisma.$queryRaw.mock.calls[0][0] as {
      strings: string[];
      values: unknown[];
    };
    expect(pageSql.strings.join(' ')).toContain('NOT EXISTS');
    expect(pageSql.values).toContain('school-a');
  });

  it('create maps the contact fields back to DB columns', async () => {
    await service.create(
      U,
      {
        name: 'Jones',
        primary_contact_phone: '0711',
        primary_contact_email: 'b@x.com',
        address: '2 Rd',
      },
      TENANT_WIDE,
    );
    expect(prisma.households.create.mock.calls[0][0].data).toEqual({
      tenant_id: T,
      name: 'Jones',
      primary_phone: '0711',
      billing_email: 'b@x.com',
      primary_address: '2 Rd',
    });
  });

  it('update scopes by tenant + 404s when nothing matched', async () => {
    prisma.$queryRaw
      .mockResolvedValueOnce([{ id: 'h-1' }])
      .mockResolvedValueOnce([{ organization_id: 'school-a' }]);
    await service.update(U, 'h-1', { name: 'New' }, SCHOOL_A);
    expect(prisma.households.updateMany.mock.calls[0][0].where).toEqual({
      id: 'h-1',
      tenant_id: T,
    });
    prisma.households.updateMany.mockResolvedValueOnce({ count: 0 });
    prisma.$queryRaw
      .mockResolvedValueOnce([{ id: 'h-x' }])
      .mockResolvedValueOnce([{ organization_id: 'school-a' }]);
    await expect(
      service.update(U, 'h-x', { name: 'x' }, SCHOOL_A),
    ).rejects.toThrow(NotFoundException);
  });

  it('denies cross-school and unlinked household updates before writing', async () => {
    prisma.$queryRaw
      .mockResolvedValueOnce([{ id: 'h-b' }])
      .mockResolvedValueOnce([{ organization_id: 'school-b' }]);
    await expect(
      service.update(U, 'h-b', { name: 'x' }, SCHOOL_A),
    ).rejects.toThrow(ForbiddenException);

    prisma.$queryRaw
      .mockResolvedValueOnce([{ id: 'h-unlinked' }])
      .mockResolvedValueOnce([]);
    await expect(
      service.update(U, 'h-unlinked', { name: 'x' }, SCHOOL_A),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.households.updateMany).not.toHaveBeenCalled();
  });

  it('denies school-scoped creation because the new household is unlinked', async () => {
    await expect(service.create(U, { name: 'x' }, SCHOOL_A)).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.households.create).not.toHaveBeenCalled();
  });

  it('degrades without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    await expect(service.list(U, {}, SCHOOL_A)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.create(U, { name: 'x' }, TENANT_WIDE)).rejects.toThrow(
      ForbiddenException,
    );
  });
});
