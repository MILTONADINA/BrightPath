import { Test, TestingModule } from '@nestjs/testing';
import { FinanceIdempotencyService } from './finance-idempotency.service';
import { PrismaService } from '../prisma/prisma.service';
import { ConflictException } from '@nestjs/common';

const U = 'user-1';
const T = 'tenant-1';

describe('FinanceIdempotencyService', () => {
  let service: FinanceIdempotencyService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    idempotency_keys: {
      findUnique: jest.Mock;
      create: jest.Mock;
      deleteMany: jest.Mock;
      updateMany: jest.Mock;
    };
    $queryRaw: jest.Mock;
    $executeRaw: jest.Mock;
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      idempotency_keys: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({}),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $queryRaw: jest.fn(),
      $executeRaw: jest.fn().mockResolvedValue(1),
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation(
      (callback: (tx: unknown) => unknown) => callback(prisma),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceIdempotencyService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FinanceIdempotencyService);
  });

  afterEach(() => jest.clearAllMocks());

  it('check returns not-executed for an unknown key', async () => {
    expect(await service.check(U, { key: 'k1' })).toEqual({ executed: false });
    expect(prisma.idempotency_keys.findUnique.mock.calls[0][0].where).toEqual({
      key: 'finance:tenant-1:k1',
      tenant_id: 'tenant-1',
    });
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(prisma.idempotency_keys.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          key: 'finance:tenant-1:k1',
          tenant_id: T,
          status_code: 102,
        }),
      }),
    );
  });

  it('check returns the memoized result for a live key', async () => {
    prisma.idempotency_keys.findUnique.mockResolvedValueOnce({
      response: { ok: 1 },
      status_code: 200,
      expires_at: new Date(Date.now() + 60000),
    });
    expect(await service.check(U, { key: 'k1' })).toEqual({
      executed: true,
      result: { ok: 1 },
    });
  });

  it('reaps only an expired completed result before reserving again', async () => {
    prisma.idempotency_keys.findUnique.mockResolvedValueOnce({
      response: { ok: 1 },
      status_code: 200,
      expires_at: new Date(Date.now() - 60000),
    });
    expect(await service.check(U, { key: 'k1' })).toEqual({ executed: false });
    expect(prisma.idempotency_keys.deleteMany).toHaveBeenCalled();
    expect(prisma.idempotency_keys.create).toHaveBeenCalled();
  });

  it('retains an expired unresolved reservation instead of duplicating the effect', async () => {
    prisma.idempotency_keys.findUnique.mockResolvedValueOnce({
      response: null,
      status_code: 102,
      expires_at: new Date(Date.now() - 60000),
    });

    expect(await service.check(U, { key: 'k1' })).toEqual({
      executed: true,
      result: undefined,
    });
    expect(prisma.idempotency_keys.deleteMany).not.toHaveBeenCalled();
    expect(prisma.idempotency_keys.create).not.toHaveBeenCalled();
  });

  it('record finalizes only the live scoped reservation', async () => {
    expect(await service.record(U, { key: 'k1', result: { a: 1 } })).toEqual({
      recorded: true,
    });
    const args = prisma.idempotency_keys.updateMany.mock.calls[0][0];
    expect(args.where).toEqual(
      expect.objectContaining({
        key: 'finance:tenant-1:k1',
        tenant_id: T,
        status_code: 102,
      }),
    );
    expect(args.data.response).toEqual({ a: 1 });
    expect(args.data.status_code).toBe(200);
  });

  it('record fails loudly when no live reservation exists', async () => {
    prisma.idempotency_keys.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      service.record(U, { key: 'k1', result: { a: 1 } }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('fails closed when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    await expect(service.check(U, { key: 'k1' })).rejects.toBeInstanceOf(
      ConflictException,
    );
    await expect(
      service.record(U, { key: 'k1', result: {} }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.idempotency_keys.updateMany).not.toHaveBeenCalled();
  });
});
