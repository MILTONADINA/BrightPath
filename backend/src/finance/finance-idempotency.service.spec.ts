import { Test, TestingModule } from '@nestjs/testing';
import { FinanceIdempotencyService } from './finance-idempotency.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

describe('FinanceIdempotencyService', () => {
  let service: FinanceIdempotencyService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    idempotency_keys: { findUnique: jest.Mock; upsert: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      idempotency_keys: {
        findUnique: jest.fn().mockResolvedValue(null),
        upsert: jest.fn().mockResolvedValue({}),
      },
    };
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
    });
  });

  it('check returns the memoized result for a live key', async () => {
    prisma.idempotency_keys.findUnique.mockResolvedValueOnce({
      response: { ok: 1 },
      expires_at: new Date(Date.now() + 60000),
    });
    expect(await service.check(U, { key: 'k1' })).toEqual({
      executed: true,
      result: { ok: 1 },
    });
  });

  it('check treats an expired key as absent', async () => {
    prisma.idempotency_keys.findUnique.mockResolvedValueOnce({
      response: { ok: 1 },
      expires_at: new Date(Date.now() - 60000),
    });
    expect(await service.check(U, { key: 'k1' })).toEqual({ executed: false });
  });

  it('record upserts the scoped key with the result', async () => {
    expect(await service.record(U, { key: 'k1', result: { a: 1 } })).toEqual({
      recorded: true,
    });
    const args = prisma.idempotency_keys.upsert.mock.calls[0][0];
    expect(args.where).toEqual({ key: 'finance:tenant-1:k1' });
    expect(args.create.tenant_id).toBe(T);
    expect(args.create.response).toEqual({ a: 1 });
  });

  it('degrades (no write) when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    expect(await service.check(U, { key: 'k1' })).toEqual({ executed: false });
    expect(await service.record(U, { key: 'k1', result: {} })).toEqual({
      recorded: false,
    });
    expect(prisma.idempotency_keys.upsert).not.toHaveBeenCalled();
  });
});
