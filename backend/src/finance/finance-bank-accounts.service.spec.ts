import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  ConflictException,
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
  currency: 'KES',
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
      updateMany: jest.Mock;
      count: jest.Mock;
    };
    $executeRaw: jest.Mock;
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      bank_accounts: {
        findMany: jest.fn().mockResolvedValue([row]),
        findFirst: jest.fn().mockResolvedValue(row),
        create: jest.fn().mockResolvedValue(row),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        count: jest.fn().mockResolvedValue(1),
      },
      $executeRaw: jest.fn().mockResolvedValue(1),
      // Interactive transaction: hand the callback the same mocked client so the
      // create/update bodies run for real (an inert $transaction mock would make
      // every assertion below vacuous).
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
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
      currency: 'KES',
      balance: null,
      balance_available: false,
      balance_source: 'unavailable',
    });
  });

  it('create maps bank_code → branch_code and persists required currency', async () => {
    await service.create(U, {
      account_name: 'Ops',
      account_number: '123',
      bank_name: 'KCB',
      bank_code: '02',
      currency: 'KES',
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

  it('create defaults optional fields while retaining required currency', async () => {
    await service.create(U, {
      account_name: 'Ops',
      account_number: '123',
      bank_name: 'KCB',
      currency: 'UGX',
      // bank_code, swift_code, is_primary all omitted → null/defaults
    } as any);
    expect(prisma.bank_accounts.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: T,
      branch_code: null,
      swift_code: null,
      currency: 'UGX',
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

  // ==========================================================================
  // F0228 — updating an existing account must not mint a second primary row.
  // ==========================================================================

  it('update patches the existing row scoped to the caller tenant (no insert)', async () => {
    prisma.bank_accounts.findFirst.mockResolvedValueOnce({
      ...row,
      account_number: '999',
    });

    const res = await service.update(U, 'b-1', {
      account_number: '999',
      bank_code: '09',
    });

    expect(prisma.bank_accounts.create).not.toHaveBeenCalled();
    const call = prisma.bank_accounts.updateMany.mock.calls[0][0];
    expect(call.where).toEqual({ id: 'b-1', tenant_id: T });
    expect(call.data).toMatchObject({
      account_number: '999',
      branch_code: '09',
    });
    expect(res).toMatchObject({ id: 'b-1', account_number: '999' });
  });

  it('update demotes every other primary account of the tenant', async () => {
    await service.update(U, 'b-1', { is_primary: true });

    const demote = prisma.bank_accounts.updateMany.mock.calls.find(
      (c: any[]) => c[0].data?.is_primary === false,
    );
    expect(demote).toBeDefined();
    expect(demote[0].where).toEqual({
      tenant_id: T,
      id: { not: 'b-1' },
      is_primary: true,
    });
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(prisma.$executeRaw.mock.calls[0][0].strings.join(' ')).toContain(
      'pg_advisory_xact_lock',
    );
    expect(prisma.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
      prisma.bank_accounts.updateMany.mock.invocationCallOrder[0],
    );
  });

  it('update leaves other accounts alone when is_primary is not claimed', async () => {
    await service.update(U, 'b-1', { account_name: 'Renamed' });

    const demote = prisma.bank_accounts.updateMany.mock.calls.find(
      (c: any[]) => c[0].data?.is_primary === false,
    );
    expect(demote).toBeUndefined();
    expect(prisma.bank_accounts.updateMany).toHaveBeenCalledTimes(1);
  });

  it('update 404s (and never creates) for an id outside the caller tenant', async () => {
    prisma.bank_accounts.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      service.update(U, 'b-other-tenant', { account_name: 'Hijack' }),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.bank_accounts.create).not.toHaveBeenCalled();
  });

  it('update 404s without a tenant context', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    await expect(
      service.update(U, 'b-1', { account_name: 'X' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('create demotes any pre-existing primary when the new account claims primary', async () => {
    await service.create(U, {
      account_name: 'Ops',
      account_number: '123',
      bank_name: 'KCB',
      is_primary: true,
    } as any);

    const demote = prisma.bank_accounts.updateMany.mock.calls.find(
      (c: any[]) => c[0].data?.is_primary === false,
    );
    expect(demote).toBeDefined();
    expect(demote[0].where).toEqual({
      tenant_id: T,
      is_primary: true,
    });
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(
      prisma.bank_accounts.updateMany.mock.invocationCallOrder[0],
    ).toBeLessThan(prisma.bank_accounts.create.mock.invocationCallOrder[0]);
  });

  it('create does not touch other accounts when the new account is not primary', async () => {
    await service.create(U, {
      account_name: 'Ops',
      account_number: '123',
      bank_name: 'KCB',
      is_primary: false,
    } as any);
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(prisma.bank_accounts.updateMany).not.toHaveBeenCalled();
  });

  it('rejects a 501st account under the serialized tenant catalogue lock', async () => {
    prisma.bank_accounts.count.mockResolvedValueOnce(500);
    await expect(
      service.create(U, {
        account_name: 'Overflow',
        account_number: '501',
        bank_name: 'KCB',
      }),
    ).rejects.toThrow(ConflictException);
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(prisma.bank_accounts.create).not.toHaveBeenCalled();
  });

  it('fails explicitly instead of presenting a capped legacy inventory as complete', async () => {
    prisma.bank_accounts.findMany.mockResolvedValueOnce(
      Array.from({ length: 501 }, (_, index) => ({
        ...row,
        id: `bank-${index}`,
      })),
    );
    await expect(service.list(U)).rejects.toThrow(ConflictException);
    expect(prisma.bank_accounts.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 501 }),
    );
  });

  it('round-trips the stored bank-account denomination', async () => {
    prisma.bank_accounts.findMany.mockResolvedValueOnce([
      { ...row, currency: 'NGN' },
    ]);
    const result = await service.list(U);
    expect(result[0].currency).toBe('NGN');
  });
});
