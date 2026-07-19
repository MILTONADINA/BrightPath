import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { BillingBankTransfersService } from './billing-bank-transfers.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

describe('BillingBankTransfersService', () => {
  let service: BillingBankTransfersService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    bank_transfer_requests: {
      findFirst: jest.Mock;
      findMany: jest.Mock;
      updateMany: jest.Mock;
    };
    payment_events: { create: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      bank_transfer_requests: {
        findFirst: jest.fn().mockResolvedValue({ id: 'bt-1' }),
        findMany: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      payment_events: { create: jest.fn().mockResolvedValue({ id: 'pe-1' }) },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BillingBankTransfersService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(BillingBankTransfersService);
  });

  afterEach(() => jest.clearAllMocks());

  it('list scopes to tenant, orders newest-first, and projects rows', async () => {
    const created = new Date('2026-01-02T03:04:05.000Z');
    prisma.bank_transfer_requests.findMany.mockResolvedValueOnce([
      {
        id: 'bt-1',
        amount: new Prisma.Decimal('1500.50'),
        status: 'instructions_sent',
        reason: 'pending review',
        created_at: created,
      },
    ]);
    const res = await service.list(U);
    const arg = prisma.bank_transfer_requests.findMany.mock.calls[0][0];
    expect(arg.where).toEqual({ tenant_id: T });
    expect(arg.orderBy).toEqual({ created_at: 'desc' });
    expect(res[0]).toMatchObject({
      id: 'bt-1',
      reference_number: 'bt-1',
      amount: 1500.5,
      status: 'instructions_sent',
      verification_notes: 'pending review',
      created_at: created.toISOString(),
    });
  });

  it('list applies the status filter when supplied', async () => {
    await service.list(U, 'verified');
    expect(
      prisma.bank_transfer_requests.findMany.mock.calls[0][0].where,
    ).toEqual({ tenant_id: T, status: 'verified' });
  });

  it('list defaults amount/status and nulls reason safely', async () => {
    prisma.bank_transfer_requests.findMany.mockResolvedValueOnce([
      {
        id: 'bt-2',
        amount: null,
        status: null,
        reason: null,
        created_at: null,
      },
    ]);
    const res = await service.list(U);
    expect(res[0]).toMatchObject({
      amount: 0,
      status: 'pending',
      created_at: '',
      verification_notes: undefined,
    });
  });

  it('verify stamps status + reviewer scoped to tenant', async () => {
    prisma.bank_transfer_requests.findFirst
      .mockResolvedValueOnce({ id: 'bt-1' })
      .mockResolvedValueOnce({ id: 'bt-1', status: 'verified' });
    const res = await service.review(U, 'bt-1', 'verify', { notes: 'ok' });
    expect(
      prisma.bank_transfer_requests.findFirst.mock.calls[0][0].where,
    ).toEqual({ id: 'bt-1', tenant_id: T });
    const data = prisma.bank_transfer_requests.updateMany.mock.calls[0][0].data;
    expect(data.status).toBe('verified');
    expect(data.approved_by).toBe(U);
    expect(data.reason).toBe('ok');
    expect(res.status).toBe('verified');
  });

  it('reject maps to rejected status', async () => {
    await service.review(U, 'bt-1', 'reject', {});
    expect(
      prisma.bank_transfer_requests.updateMany.mock.calls[0][0].data.status,
    ).toBe('rejected');
  });

  it('review guards the write to still-pending rows (compare-and-set)', async () => {
    await service.review(U, 'bt-1', 'verify', {});
    expect(
      prisma.bank_transfer_requests.updateMany.mock.calls[0][0].where,
    ).toEqual({ id: 'bt-1', tenant_id: T, status: 'pending' });
  });

  it('review 409s an already-reviewed row and does not overwrite it', async () => {
    // CAS matched no pending row → a terminal state cannot be re-flipped.
    prisma.bank_transfer_requests.updateMany.mockResolvedValueOnce({
      count: 0,
    });
    await expect(service.review(U, 'bt-1', 'reject', {})).rejects.toThrow(
      ConflictException,
    );
    // No re-read (which would represent returning a mutated row) happened.
    expect(prisma.bank_transfer_requests.findFirst).toHaveBeenCalledTimes(1);
  });

  it('review 404s a foreign-tenant request', async () => {
    prisma.bank_transfer_requests.findFirst.mockResolvedValueOnce(null);
    await expect(service.review(U, 'bt-x', 'verify', {})).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.bank_transfer_requests.updateMany).not.toHaveBeenCalled();
  });

  it('logPaymentEvent stores money as Decimal with tenant + creator from JWT', async () => {
    await service.logPaymentEvent(U, {
      payment_type: 'subscription',
      payment_method: 'bank_transfer',
      amount: 1500.5,
      currency: 'KES',
      status: 'completed',
      transaction_id: 'REF1',
    });
    const data = prisma.payment_events.create.mock.calls[0][0].data;
    expect(data.tenant_id).toBe(T);
    expect(data.created_by).toBe(U);
    expect(data.amount).toBeInstanceOf(Prisma.Decimal);
    expect(data.amount.toString()).toBe('1500.5');
  });

  it('logPaymentEvent nulls transaction_id and description when omitted', async () => {
    await service.logPaymentEvent(U, {
      payment_type: 'subscription',
      payment_method: 'mpesa',
      amount: 100,
      currency: 'KES',
      status: 'pending',
    });
    const data = prisma.payment_events.create.mock.calls[0][0].data;
    expect(data.transaction_id).toBeNull();
    expect(data.description).toBeNull();
  });

  it('review omits reason when no notes supplied', async () => {
    await service.review(U, 'bt-1', 'verify', {});
    const data = prisma.bank_transfer_requests.updateMany.mock.calls[0][0].data;
    expect(data.reason).toBeUndefined();
  });

  it('throws Forbidden without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    await expect(
      service.logPaymentEvent(U, {
        payment_type: 'subscription',
        payment_method: 'bank_transfer',
        amount: 1,
        currency: 'KES',
        status: 'completed',
      }),
    ).rejects.toThrow(ForbiddenException);
  });
});
