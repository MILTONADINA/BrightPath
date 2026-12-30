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
const PAYMENT = '11111111-1111-4111-8111-111111111111';
const ACCOUNT = '22222222-2222-4222-8222-222222222222';

describe('BillingBankTransfersService', () => {
  let service: BillingBankTransfersService;
  let prisma: any;

  const pending = (overrides: Record<string, unknown> = {}) => ({
    id: PAYMENT,
    invoice_id: 'invoice-1',
    amount: new Prisma.Decimal('1500.50'),
    currency: 'KES',
    payment_reference: 'BANK-REF-1',
    status: 'pending',
    notes: 'payer note',
    metadata: { bank_account_id: ACCOUNT },
    created_at: new Date('2026-01-02T03:04:05.000Z'),
    invoices: { invoice_number: 'INV-001' },
    ...overrides,
  });

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      payments: {
        findFirst: jest.fn().mockResolvedValue(pending()),
        findMany: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      bank_accounts: { findMany: jest.fn().mockResolvedValue([]) },
      invoices: {
        // a school-fee invoice always belongs to a learner in a school: the service scopes this path by
        // students.organization_id, and the shared credit helper reads it to compute the obligation headroom
        findFirst: jest.fn().mockResolvedValue({
          amount_paid: new Prisma.Decimal('1500.50'),
          total_amount: new Prisma.Decimal('1500.50'),
          students: { organization_id: 'school-a' },
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      payment_events: { create: jest.fn().mockResolvedValue({ id: 'pe-1' }) },
      // the shared-obligation headroom the credit helper computes after the increment (no other credit on this invoice)
      ledger_allocations: {
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }),
      },
      ledger_adjustments: {
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }),
      },
      finance_waivers: {
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }),
      },
      aid_credits: { groupBy: jest.fn().mockResolvedValue([]) },
    };
    prisma.$queryRaw = jest.fn().mockImplementation((query) => {
      const sql = query?.strings?.join(' ') ?? '';
      if (sql.includes('locked_payment AS MATERIALIZED')) {
        return Promise.resolve([{ payments: 1n }]);
      }
      if (sql.includes('locked_invoice AS MATERIALIZED')) {
        return Promise.resolve([{ invoices: 1n }]);
      }
      if (sql.includes('poisoned_invoice_relation')) {
        return Promise.resolve([
          {
            poisoned_invoice_relation: false,
            poisoned_payment_relation: false,
          },
        ]);
      }
      return Promise.resolve([]);
    });
    prisma.$transaction = jest.fn(async (callback: (tx: any) => unknown) =>
      callback(prisma),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BillingBankTransfersService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(BillingBankTransfersService);
  });

  afterEach(() => jest.clearAllMocks());

  it('lists the canonical payer payment with exact money and real evidence', async () => {
    prisma.payments.findMany.mockResolvedValueOnce([pending()]);
    prisma.bank_accounts.findMany.mockResolvedValueOnce([
      {
        id: ACCOUNT,
        bank_name: 'KCB',
        account_name: 'BrightPath School',
        account_number: '001122',
      },
    ]);

    const result = await service.list(U, { limit: 50 });
    expect(prisma.payments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: T,
          payment_method: 'bank_transfer',
          deleted_at: null,
        }),
        take: 51,
      }),
    );
    expect(result.data[0]).toEqual(
      expect.objectContaining({
        id: PAYMENT,
        reference_number: 'BANK-REF-1',
        amount: '1500.50',
        currency: 'KES',
        invoice_number: 'INV-001',
        submitted_notes: 'payer note',
        destination_account: expect.objectContaining({ bank_name: 'KCB' }),
      }),
    );
  });

  it('returns cursor metadata and scopes server search/status', async () => {
    prisma.payments.findMany.mockResolvedValueOnce([
      pending({ id: PAYMENT }),
      pending({ id: '33333333-3333-4333-8333-333333333333' }),
    ]);
    const result = await service.list(U, {
      status: 'pending',
      search: ' INV-001 ',
      cursor: '44444444-4444-4444-8444-444444444444',
      limit: 1,
    });
    const query = prisma.payments.findMany.mock.calls[0][0];
    expect(query.where).toEqual(
      expect.objectContaining({ tenant_id: T, status: 'pending' }),
    );
    expect(query.where.OR).toHaveLength(2);
    expect(query.cursor).toEqual({
      id: '44444444-4444-4444-8444-444444444444',
    });
    expect(query.skip).toBe(1);
    expect(result).toMatchObject({
      data: [{ id: PAYMENT }],
      meta: { has_more: true, next_cursor: PAYMENT },
    });
  });

  it('preserves the route-authorizing school scope on review reads', async () => {
    const scope = { tenantWide: false, organizationIds: ['school-a'] };
    await service.list(U, { limit: 50 }, T, scope);
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    const where = prisma.payments.findMany.mock.calls[0][0].where;
    expect(where.tenant_id).toBe(T);
    expect(where.AND).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          students: {
            is: { organization_id: { in: ['school-a'] } },
          },
        }),
      ]),
    );
  });

  it('does not query a malformed destination-account id', async () => {
    prisma.payments.findMany.mockResolvedValueOnce([
      pending({ metadata: { bank_account_id: 'not-a-uuid' } }),
    ]);
    const result = await service.list(U, { limit: 50 });
    expect(prisma.bank_accounts.findMany).not.toHaveBeenCalled();
    expect(result.data[0].destination_account).toBeNull();
  });

  it('refuses the credit when another held credit already consumes the shared obligation headroom (SEC-026)', async () => {
    // paid == total, plus a held ledger credit of 100.00 on the same obligation: headroom is negative
    prisma.ledger_adjustments.aggregate.mockResolvedValue({
      _sum: { amount: new Prisma.Decimal('100.00') },
    });
    await expect(
      service.review(U, PAYMENT, 'verify', { notes: 'seen' }),
    ).rejects.toThrow(/over-credit the invoice shared obligation headroom/);
  });

  it('verifies inside one transaction, credits the invoice, and audits exact data', async () => {
    const result = await service.review(U, PAYMENT, 'verify', {
      notes: 'seen',
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.payments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: PAYMENT,
          tenant_id: T,
          payment_method: 'bank_transfer',
        }),
      }),
    );
    expect(prisma.payments.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'completed' }),
      }),
    );
    expect(prisma.invoices.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { amount_paid: { increment: expect.any(Prisma.Decimal) } },
      }),
    );
    expect(prisma.payment_events.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: T,
        created_by: U,
        amount: expect.any(Prisma.Decimal),
        currency: 'KES',
        status: 'completed',
        transaction_id: 'BANK-REF-1',
        description: 'seen',
      }),
    });
    expect(result).toEqual({ id: PAYMENT, status: 'completed' });
  });

  it('uses the signed tenant and current locked payment fields for the audit event', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: 'wrong' });
    prisma.payments.findFirst
      .mockResolvedValueOnce(pending({ amount: new Prisma.Decimal('1.00') }))
      .mockResolvedValueOnce({
        amount: new Prisma.Decimal('2.00'),
        currency: 'USD',
        payment_reference: 'CURRENT-REF',
      });
    await service.review(U, PAYMENT, 'reject', {}, T);
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    expect(prisma.payment_events.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: T,
        amount: new Prisma.Decimal('2.00'),
        currency: 'USD',
        transaction_id: 'CURRENT-REF',
      }),
    });
  });

  it('rejects with a guarded payment transition and no invoice credit', async () => {
    const result = await service.review(U, PAYMENT, 'reject', {
      notes: 'no match',
    });
    expect(prisma.payments.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: 'pending', tenant_id: T }),
        data: expect.objectContaining({ status: 'failed' }),
      }),
    );
    expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
    expect(prisma.payment_events.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        status: 'failed',
        description: 'no match',
      }),
    });
    expect(result).toEqual({ id: PAYMENT, status: 'failed' });
  });

  it('surfaces audit failure from the same transaction callback', async () => {
    prisma.payment_events.create.mockRejectedValueOnce(new Error('audit down'));
    await expect(
      service.review(U, PAYMENT, 'reject', { notes: 'no match' }),
    ).rejects.toThrow('audit down');
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('does not enumerate a payment outside the caller tenant', async () => {
    prisma.payments.findFirst.mockResolvedValueOnce(null);
    await expect(service.review(U, PAYMENT, 'verify', {})).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.payments.updateMany).not.toHaveBeenCalled();
    expect(prisma.payment_events.create).not.toHaveBeenCalled();
  });

  it.each([
    ['completed', {}],
    ['failed', {}],
    ['pending', { currency: null }],
  ])('refuses an unreviewable %s payment', async (status, extra) => {
    prisma.payments.findFirst.mockResolvedValueOnce(
      pending({ status, ...extra }),
    );
    await expect(service.review(U, PAYMENT, 'verify', {})).rejects.toThrow(
      ConflictException,
    );
    expect(prisma.payment_events.create).not.toHaveBeenCalled();
  });

  it('stores standalone event money from its exact string DTO', async () => {
    await service.logPaymentEvent(U, {
      payment_type: 'subscription',
      payment_method: 'bank_transfer',
      amount: '1500.50',
      currency: 'KES',
      status: 'completed',
      transaction_id: 'REF1',
    });
    const data = prisma.payment_events.create.mock.calls[0][0].data;
    expect(data.amount).toBeInstanceOf(Prisma.Decimal);
    expect(data.amount.toFixed(2)).toBe('1500.50');
  });

  it('throws Forbidden without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    await expect(service.list(U, { limit: 50 })).rejects.toThrow(
      ForbiddenException,
    );
  });
});
