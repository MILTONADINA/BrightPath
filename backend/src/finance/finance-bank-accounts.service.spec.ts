import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  NotFoundException,
  NotImplementedException,
} from '@nestjs/common';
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

  it('list maps branch_code and marks the unavailable balance source', async () => {
    const res = await service.list(U);
    expect(res[0]).toMatchObject({
      id: 'b-1',
      bank_code: '01',
      is_primary: true,
      balance: null,
      balance_available: false,
      balance_source: 'unavailable',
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

  it('sync confirms ownership then fails 501 (no bank feed)', async () => {
    await expect(service.sync(U, 'b-1')).rejects.toThrow(
      NotImplementedException,
    );
    expect(prisma.bank_accounts.findFirst).toHaveBeenCalled();
  });

  it('transactions confirms ownership then fails 501 instead of fabricating empty', async () => {
    await expect(service.transactions(U, 'b-1')).rejects.toThrow(
      NotImplementedException,
    );
    expect(prisma.bank_accounts.findFirst).toHaveBeenCalled();
  });

  it('degrades without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    expect(await service.list(U)).toEqual([]);
    await expect(service.create(U, {} as any)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.getOne(U, 'b-1')).rejects.toThrow(NotFoundException);
  });

  it('toDto falls back when branch_code and is_primary are null (nullish arms)', async () => {
    prisma.bank_accounts.findMany.mockResolvedValueOnce([
      { ...row, branch_code: null, is_primary: null, created_at: null },
    ]);
    const res = await service.list(U);
    expect(res[0].bank_code).toBeUndefined();
    expect(res[0].is_primary).toBe(false);
    expect(res[0].balance).toBeNull();
    expect(res[0].balance_available).toBe(false);
  });

  it('create defaults branch_code/swift_code/currency/is_primary when omitted', async () => {
    await service.create(U, {
      account_name: 'Ops',
      account_number: '123',
      bank_name: 'KCB',
      // bank_code, swift_code, currency, is_primary all omitted → null/defaults
    } as any);
    expect(prisma.bank_accounts.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: T,
      branch_code: null,
      swift_code: null,
      currency: 'KES',
      is_primary: false,
    });
  });

  it('create honours explicit swift_code, currency and is_primary', async () => {
    await service.create(U, {
      account_name: 'Ops',
      account_number: '123',
      bank_name: 'KCB',
      bank_code: '07',
      swift_code: 'KCBLKENX',
      currency: 'USD',
      is_primary: true,
    } as any);
    expect(prisma.bank_accounts.create.mock.calls[0][0].data).toMatchObject({
      branch_code: '07',
      swift_code: 'KCBLKENX',
      currency: 'USD',
      is_primary: true,
    });
  });

  it('transactions confirms ownership then 404s when the row is in another tenant', async () => {
    prisma.bank_accounts.findFirst.mockResolvedValueOnce(null);
    await expect(service.transactions(U, 'b-x')).rejects.toThrow(
      NotFoundException,
    );
  });
});
