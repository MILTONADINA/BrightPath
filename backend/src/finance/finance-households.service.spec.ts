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

describe('FinanceHouseholdsService', () => {
  let service: FinanceHouseholdsService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    households: {
      findMany: jest.Mock;
      create: jest.Mock;
      updateMany: jest.Mock;
      findFirst: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      households: {
        findMany: jest.fn().mockResolvedValue([row]),
        create: jest.fn().mockResolvedValue(row),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue(row),
      },
    };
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
    const res = await service.list(U);
    expect(res[0]).toEqual({
      id: 'h-1',
      tenant_id: T,
      name: 'Smith',
      primary_contact_name: null,
      primary_contact_phone: '0700',
      primary_contact_email: 'a@x.com',
      address: '1 St',
      created_at: null,
    });
  });

  it('create maps the contact fields back to DB columns', async () => {
    await service.create(U, {
      name: 'Jones',
      primary_contact_phone: '0711',
      primary_contact_email: 'b@x.com',
      address: '2 Rd',
    });
    expect(prisma.households.create.mock.calls[0][0].data).toEqual({
      tenant_id: T,
      name: 'Jones',
      primary_phone: '0711',
      billing_email: 'b@x.com',
      primary_address: '2 Rd',
    });
  });

  it('update scopes by tenant + 404s when nothing matched', async () => {
    await service.update(U, 'h-1', { name: 'New' });
    expect(prisma.households.updateMany.mock.calls[0][0].where).toEqual({
      id: 'h-1',
      tenant_id: T,
    });
    prisma.households.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(service.update(U, 'h-x', { name: 'x' })).rejects.toThrow(
      NotFoundException,
    );
  });

  it('degrades without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    expect(await service.list(U)).toEqual([]);
    await expect(service.create(U, { name: 'x' })).rejects.toThrow(
      ForbiddenException,
    );
  });
});
