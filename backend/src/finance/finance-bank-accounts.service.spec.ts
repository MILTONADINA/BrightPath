import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { FinanceBankAccountsService } from './finance-bank-accounts.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';
const row = {
  id: 'b-1',
  tenant_id: T,
  account_name: 'Ops',
  account_number: '123',
  bank_name: 'KCB',
  branch_code: '01',
  is_primary: true,
  created_at: null,
};

describe('FinanceBankAccountsService', () => {
  let service: FinanceBankAccountsService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    bank_accounts: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      bank_accounts: {
        findMany: jest.fn().mockResolvedValue([row]),
        findFirst: jest.fn().mockResolvedValue(row),
        create: jest.fn().mockResolvedValue(row),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceBankAccountsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FinanceBankAccountsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('list maps branch_code → bank_code + defaults balance', async () => {
    const res = await service.list(U);
    expect(res[0]).toMatchObject({
      id: 'b-1',
      bank_code: '01',
      is_primary: true,
      balance: 0,
    });
  });

  it('create maps bank_code → branch_code + defaults currency', async () => {
    await service.create(U, {
      account_name: 'Ops',
      account_number: '123',
      bank_name: 'KCB',
      bank_code: '02',
    });
    expect(prisma.bank_accounts.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: T,
      branch_code: '02',
      currency: 'KES',
      is_primary: false,
    });
  });

  it('getOne 404s when not in the tenant', async () => {
    prisma.bank_accounts.findFirst.mockResolvedValueOnce(null);
    await expect(service.getOne(U, 'b-x')).rejects.toThrow(NotFoundException);
  });

  it('sync confirms ownership then reports success', async () => {
    expect(await service.sync(U, 'b-1')).toEqual({ success: true });
    expect(prisma.bank_accounts.findFirst).toHaveBeenCalled();
  });

  it('transactions confirms ownership then returns empty', async () => {
    expect(await service.transactions(U, 'b-1')).toEqual([]);
  });

  it('degrades without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    expect(await service.list(U)).toEqual([]);
    await expect(service.create(U, {} as any)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.getOne(U, 'b-1')).rejects.toThrow(NotFoundException);
  });
});
