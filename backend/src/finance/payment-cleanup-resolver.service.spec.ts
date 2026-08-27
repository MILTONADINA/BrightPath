import { Test, TestingModule } from '@nestjs/testing';
import { PaymentCleanupResolverService } from './payment-cleanup-resolver.service';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { lockAndAssertPaymentRelations } from './finance-exact-relation-guard.helper';
import { FinanceRelationIntegrityException } from './finance-relation-integrity-preflight.helper';

jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest.fn().mockResolvedValue(undefined),
  lockAndAssertPaymentRelations: jest.fn().mockResolvedValue(undefined),
}));

const paymentGuard = lockAndAssertPaymentRelations as jest.Mock;

describe('PaymentCleanupResolverService', () => {
  let service: PaymentCleanupResolverService;

  const mockTx = {
    $queryRaw: jest.fn(),
    payments: {
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
    invoices: {
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    profiles: { findFirst: jest.fn() },
    students: { findFirst: jest.fn() },
    guardians: { findFirst: jest.fn() },
    student_guardians: { findFirst: jest.fn() },
    notifications: { create: jest.fn() },
  };

  const mockPrismaService = {
    $transaction: jest.fn((cb: any) => cb(mockTx)),
    payment_history: {
      create: jest.fn(async (args: { select?: { id?: boolean } }) => {
        if (args.select?.id !== true) {
          throw new Error('P2022: payment_history.deleted_at missing');
        }
        return { id: 'history-1' };
      }),
    },
  };

  const makePayment = (overrides: Record<string, unknown> = {}) => ({
    id: 'pay-1',
    tenant_id: 't1',
    payment_reference: 'ref-1',
    payment_method: 'mpesa',
    invoice_id: 'inv-1',
    amount: 500,
    ...overrides,
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentCleanupResolverService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<PaymentCleanupResolverService>(
      PaymentCleanupResolverService,
    );

    mockTx.payments.updateMany.mockResolvedValue({ count: 1 });
    paymentGuard.mockResolvedValue(undefined);
    mockTx.payments.findFirst.mockImplementation(
      ({ where }: { where: { id: string; tenant_id: string } }) =>
        Promise.resolve({
          ...makePayment({
            id: where.id,
            tenant_id: where.tenant_id,
            invoice_id:
              where.id === 'pay-poison'
                ? 'inv-poison'
                : where.id === 'pay-good'
                  ? 'inv-good'
                  : 'inv-1',
          }),
          currency: 'KES',
          student_id: 'student-1',
          guardian_id: null,
          processed_by: null,
          metadata: {},
        }),
    );
    mockTx.$queryRaw.mockImplementation((query: { values?: unknown[] }) => {
      if (
        String((query as { text?: string }).text).includes('locked_allocations')
      ) {
        return Promise.resolve([
          {
            allocations: 0n,
            valid_allocations: 0n,
            allocation_invoices: 0n,
            reversed_invoices: 0n,
            deleted_allocations: 0n,
          },
        ]);
      }
      const id = String(query.values?.[0] ?? 'pay-1');
      return Promise.resolve([
        {
          id,
          invoice_id:
            id === 'pay-poison'
              ? 'inv-poison'
              : id === 'pay-good'
                ? 'inv-good'
                : 'inv-1',
          metadata: {},
        },
      ]);
    });
    // creditInvoice() does an atomic {increment} (claimed → count 1) then
    // re-reads the POST-increment total to derive status (R10-09 sibling).
    // Default re-read = fully paid (500 of 500).
    mockTx.invoices.updateMany.mockResolvedValue({ count: 1 });
    mockTx.invoices.findFirst.mockResolvedValue({
      amount_paid: 500,
      total_amount: 500,
    });
    mockTx.invoices.update.mockResolvedValue({});
    mockTx.notifications.create.mockResolvedValue({ id: 'receipt-1' });
    mockTx.profiles.findFirst.mockResolvedValue({ id: 'payer-1' });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('applyResolutions', () => {
    it('does nothing when all buckets are empty (no transaction)', async () => {
      await service.applyResolutions([], [], []);
      expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
      expect(mockPrismaService.payment_history.create).not.toHaveBeenCalled();
    });

    it('transitions a completed payment and increments its invoice', async () => {
      mockTx.payments.updateMany.mockResolvedValue({ count: 1 });

      await service.applyResolutions(
        [{ payment: makePayment(), metadata: { foo: 'bar' }, retryCount: 2 }],
        [],
        [],
      );

      expect(mockTx.payments.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'pay-1',
            tenant_id: 't1',
            status: 'pending',
          },
          data: expect.objectContaining({ status: 'completed' }),
        }),
      );
      // R4-19 + R10-09: the credit must recompute invoice.status from the
      // POST-increment total, not just bump amount_paid. A 500 payment fully
      // covers the 500 invoice → 'paid'. The increment is atomic and the status
      // is derived from a tenant-scoped re-read AFTER it (never a stale read).
      expect(mockTx.invoices.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'inv-1',
          tenant_id: 't1',
          deleted_at: null,
          status: { notIn: ['cancelled', 'void', 'refunded'] },
        },
        // Exact-money increment: the credit reaches the Decimal column as a
        // Decimal, never a float that could drift a cent.
        data: { amount_paid: { increment: new Prisma.Decimal(500) } },
      });
      expect(mockTx.invoices.findFirst).toHaveBeenCalledWith({
        where: { id: 'inv-1', tenant_id: 't1', deleted_at: null },
        select: { amount_paid: true, total_amount: true },
      });
      expect(mockTx.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'inv-1', tenant_id: 't1', deleted_at: null },
        data: expect.objectContaining({ status: 'paid' }),
      });
      // logResolution runs after the transaction
      expect(mockPrismaService.payment_history.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ new_status: 'completed' }),
        }),
      );
    });

    it('commits an MTN receipt with stale-payment settlement, independent of callback retries', async () => {
      const payment = makePayment({
        id: '50000000-0000-4000-8000-000000000005',
        payment_method: 'mtn',
        student_id: 'student-1',
        guardian_id: null,
        processed_by: 'payer-1',
        amount: new Prisma.Decimal('1842.75'),
        currency: 'UGX',
      });
      mockTx.payments.findFirst.mockResolvedValue(payment);

      await service.applyResolutions(
        [{ payment, metadata: {}, retryCount: 1 }],
        [],
        [],
      );

      expect(mockTx.notifications.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 't1',
          recipient_id: 'payer-1',
          body: 'MTN Mobile Money payment of UGX 1842.75 received successfully.',
          metadata: {
            payment_id: payment.id,
            provider: 'mtn',
            currency: 'UGX',
          },
        }),
        select: { id: true },
      });
      expect(
        mockTx.notifications.create.mock.invocationCallOrder[0],
      ).toBeLessThan(
        mockPrismaService.payment_history.create.mock.invocationCallOrder[0],
      );
    });

    it('R4-19: leaves a partly-paid invoice as partial (status recomputed, not stuck)', async () => {
      mockTx.payments.updateMany.mockResolvedValue({ count: 1 });
      // invoice had 100 of 500 paid; a 200 cleanup credit → POST-increment 300/500
      // → partial (status derived from the re-read, not the pre-increment 100).
      mockTx.invoices.findFirst.mockResolvedValue({
        amount_paid: 300,
        total_amount: 500,
      });
      mockTx.payments.findFirst.mockResolvedValue(makePayment({ amount: 200 }));

      await service.applyResolutions(
        [
          {
            payment: makePayment({ amount: 200 }),
            metadata: {},
            retryCount: 0,
          },
        ],
        [],
        [],
      );

      expect(mockTx.invoices.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'inv-1',
          tenant_id: 't1',
          deleted_at: null,
          status: { notIn: ['cancelled', 'void', 'refunded'] },
        },
        data: { amount_paid: { increment: new Prisma.Decimal(200) } },
      });
      expect(mockTx.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'inv-1', tenant_id: 't1', deleted_at: null },
        data: expect.objectContaining({ status: 'partial' }),
      });
    });

    it('rolls back and quarantines a completion whose invoice cannot be credited', async () => {
      mockTx.payments.updateMany.mockResolvedValue({ count: 1 });
      mockTx.invoices.updateMany.mockResolvedValue({ count: 0 });

      await service.applyResolutions(
        [{ payment: makePayment(), metadata: {}, retryCount: 0 }],
        [],
        [],
      );

      expect(mockTx.payments.updateMany).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: {
            id: 'pay-1',
            tenant_id: 't1',
            status: 'pending',
            invoice_id: 'inv-1',
          },
          data: expect.objectContaining({
            status: 'completed',
            invoice_id: null,
            metadata: expect.objectContaining({
              needs_review: true,
              original_invoice_id: 'inv-1',
            }),
          }),
        }),
      );
      expect(mockPrismaService.payment_history.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ new_status: 'needs_review' }),
        }),
      );
    });

    it('quarantines provider-completed cash that would over-credit the remaining invoice balance', async () => {
      // Another payment won the race and left only 20 due (80/100 paid): after
      // this captured 30 is incremented, the canonical read sees 110/100.
      mockTx.invoices.findFirst.mockResolvedValue({
        amount_paid: 110,
        total_amount: 100,
      });
      mockTx.$queryRaw.mockResolvedValueOnce([
        {
          id: 'pay-1',
          invoice_id: 'inv-1',
          metadata: { provider_status: 'completed' },
        },
      ]);

      await service.applyResolutions(
        [
          {
            payment: makePayment({ amount: 30 }),
            metadata: { provider_status: 'completed' },
            retryCount: 1,
          },
        ],
        [],
        [],
      );

      expect(mockTx.payments.updateMany).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: {
            id: 'pay-1',
            tenant_id: 't1',
            status: 'pending',
            invoice_id: 'inv-1',
          },
          data: expect.objectContaining({
            status: 'completed',
            invoice_id: null,
            metadata: expect.objectContaining({
              needs_review: true,
              provider_status: 'completed',
            }),
          }),
        }),
      );
      expect(mockPrismaService.payment_history.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ new_status: 'needs_review' }),
        }),
      );
    });

    it('quarantines one uncreditable completion without blocking another tenant', async () => {
      mockTx.payments.updateMany.mockResolvedValue({ count: 1 });
      mockTx.invoices.updateMany.mockImplementation(
        async ({ where, data }: Record<string, any>) => {
          if (where.id === 'inv-poison' && data.amount_paid?.increment) {
            return { count: 0 };
          }
          return { count: 1 };
        },
      );
      mockTx.invoices.findFirst.mockResolvedValue({
        amount_paid: 500,
        total_amount: 500,
      });

      await expect(
        service.applyResolutions(
          [
            {
              payment: makePayment({
                id: 'pay-poison',
                tenant_id: 'tenant-poison',
                invoice_id: 'inv-poison',
              }),
              metadata: {},
              retryCount: 1,
            },
            {
              payment: makePayment({
                id: 'pay-good',
                tenant_id: 'tenant-good',
                invoice_id: 'inv-good',
              }),
              metadata: {},
              retryCount: 0,
            },
          ],
          [],
          [],
        ),
      ).resolves.toBeUndefined();

      expect(mockTx.payments.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'pay-good',
            tenant_id: 'tenant-good',
            status: 'pending',
          },
          data: expect.objectContaining({ status: 'completed' }),
        }),
      );
      expect(mockTx.payments.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'pay-poison',
            tenant_id: 'tenant-poison',
            status: 'pending',
            invoice_id: 'inv-poison',
          },
          data: expect.objectContaining({
            status: 'completed',
            invoice_id: null,
            metadata: expect.objectContaining({ needs_review: true }),
          }),
        }),
      );
      expect(mockPrismaService.payment_history.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            payment_id: 'pay-good',
            new_status: 'completed',
          }),
        }),
      );
    });

    it('quarantines provider-confirmed cash when exact relation proof rejects it', async () => {
      paymentGuard.mockRejectedValueOnce(
        new FinanceRelationIntegrityException('Provider cleanup payment'),
      );
      mockTx.$queryRaw.mockResolvedValueOnce([
        {
          id: 'pay-poison',
          invoice_id: 'inv-poison',
          metadata: { provider_status: 'completed' },
        },
      ]);

      await service.applyResolutions(
        [
          {
            payment: makePayment({
              id: 'pay-poison',
              invoice_id: 'inv-poison',
            }),
            metadata: { provider_status: 'completed' },
            retryCount: 1,
          },
        ],
        [],
        [],
      );

      expect(mockTx.invoices.updateMany).not.toHaveBeenCalled();
      expect(mockTx.payments.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'pay-poison',
            tenant_id: 't1',
            status: 'pending',
            invoice_id: 'inv-poison',
          },
          data: expect.objectContaining({
            status: 'completed',
            invoice_id: null,
            metadata: expect.objectContaining({
              provider_confirmed: true,
              needs_review: true,
              quarantine_kind: 'captured_cash',
              quarantined_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
              original_invoice_id: 'inv-poison',
              review_reason: 'provider_completed_invoice_uncreditable',
            }),
          }),
        }),
      );
      expect(mockPrismaService.payment_history.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ new_status: 'needs_review' }),
        }),
      );
    });

    it('records provider failure but flags a relation-poisoned payment', async () => {
      paymentGuard.mockRejectedValueOnce(
        new FinanceRelationIntegrityException(
          'Provider-failed cleanup payment',
        ),
      );
      mockTx.payments.findFirst.mockResolvedValueOnce({
        id: 'pay-failed-poison',
        invoice_id: 'inv-poison',
        metadata: { provider_status: 'failed' },
      });

      await service.applyResolutions(
        [],
        [
          {
            payment: makePayment({ id: 'pay-failed-poison' }),
            metadata: {},
            retryCount: 0,
          },
        ],
        [],
      );

      expect(mockTx.payments.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'failed',
            metadata: expect.objectContaining({
              needs_review: true,
              review_reason: 'relation_integrity_failure',
            }),
          }),
        }),
      );
    });

    it('stops blind retries and flags a relation-poisoned pending payment', async () => {
      paymentGuard.mockRejectedValueOnce(
        new FinanceRelationIntegrityException(
          'Provider-pending cleanup payment',
        ),
      );
      mockTx.payments.findFirst.mockResolvedValueOnce({
        id: 'pay-pending-poison',
        invoice_id: 'inv-poison',
        metadata: { cleanup_retries: 1 },
      });

      await service.applyResolutions(
        [],
        [],
        [
          {
            payment: makePayment({ id: 'pay-pending-poison' }),
            metadata: {},
            retryCount: 1,
          },
        ],
      );

      expect(mockTx.payments.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            metadata: expect.objectContaining({
              cleanup_retries: 2,
              needs_review: true,
              review_reason: 'relation_integrity_failure',
            }),
          },
        }),
      );
    });

    it('continues when independent completed, failed, and retry writes error', async () => {
      mockPrismaService.$transaction
        .mockRejectedValueOnce(new Error('completed write failed'))
        .mockRejectedValueOnce(new Error('failed write failed'))
        .mockRejectedValueOnce(new Error('retry write failed'));

      await expect(
        service.applyResolutions(
          [{ payment: makePayment(), metadata: {}, retryCount: 0 }],
          [
            {
              payment: makePayment({ id: 'pay-failed' }),
              metadata: {},
              retryCount: 0,
            },
          ],
          [
            {
              payment: makePayment({ id: 'pay-retry' }),
              metadata: {},
              retryCount: 0,
            },
          ],
        ),
      ).resolves.toBeUndefined();
      expect(mockPrismaService.payment_history.create).not.toHaveBeenCalled();
    });

    it('does not audit a quarantine when a callback wins its pending CAS', async () => {
      mockTx.payments.updateMany
        .mockResolvedValueOnce({ count: 1 })
        .mockResolvedValueOnce({ count: 0 });
      mockTx.invoices.updateMany.mockResolvedValue({ count: 0 });

      await service.applyResolutions(
        [{ payment: makePayment(), metadata: {}, retryCount: 0 }],
        [],
        [],
      );

      expect(mockPrismaService.payment_history.create).not.toHaveBeenCalled();
    });

    it('keeps processing after a committed resolution audit fails', async () => {
      mockTx.payments.findFirst.mockResolvedValue(
        makePayment({ invoice_id: null }),
      );
      mockPrismaService.payment_history.create.mockRejectedValueOnce(
        new Error('audit table unavailable'),
      );

      await expect(
        service.applyResolutions(
          [
            {
              payment: makePayment({ invoice_id: null }),
              metadata: {},
              retryCount: 0,
            },
          ],
          [],
          [],
        ),
      ).resolves.toBeUndefined();
      expect(mockPrismaService.payment_history.create).toHaveBeenCalledTimes(1);
    });

    it('skips invoice increment when payment was already processed (count=0)', async () => {
      mockTx.payments.updateMany.mockResolvedValue({ count: 0 });

      await service.applyResolutions(
        [{ payment: makePayment(), metadata: {}, retryCount: 0 }],
        [],
        [],
      );

      expect(mockTx.invoices.updateMany).not.toHaveBeenCalled();
    });

    it('writes NO payment_history row for a completed payment the CAS skipped (count=0)', async () => {
      // A provider callback resolved the payment between findMany and the tx,
      // so the CAS updateMany matches 0 rows. Logging here would insert a FALSE
      // 'auto_cleanup' event with a wrong old_status='pending'.
      mockTx.payments.updateMany.mockResolvedValue({ count: 0 });

      await service.applyResolutions(
        [{ payment: makePayment(), metadata: {}, retryCount: 0 }],
        [],
        [],
      );

      expect(mockPrismaService.payment_history.create).not.toHaveBeenCalled();
    });

    it('writes NO payment_history row for a failed payment the CAS skipped (count=0)', async () => {
      mockTx.payments.updateMany.mockResolvedValue({ count: 0 });

      await service.applyResolutions(
        [],
        [
          {
            payment: makePayment({ id: 'pay-fail', invoice_id: null }),
            metadata: {},
            retryCount: 1,
          },
        ],
        [],
      );

      expect(mockPrismaService.payment_history.create).not.toHaveBeenCalled();
    });

    it('logs only the completed entries whose CAS matched (mixed count 1/0)', async () => {
      mockTx.payments.findFirst
        .mockResolvedValueOnce(makePayment({ id: 'pay-a', invoice_id: null }))
        .mockResolvedValueOnce(makePayment({ id: 'pay-b', invoice_id: null }));
      mockTx.payments.updateMany
        .mockResolvedValueOnce({ count: 1 }) // pay-a matched
        .mockResolvedValueOnce({ count: 0 }); // pay-b already resolved by callback

      await service.applyResolutions(
        [
          {
            payment: makePayment({ id: 'pay-a', invoice_id: null }),
            metadata: {},
            retryCount: 0,
          },
          {
            payment: makePayment({ id: 'pay-b', invoice_id: null }),
            metadata: {},
            retryCount: 0,
          },
        ],
        [],
        [],
      );

      expect(mockPrismaService.payment_history.create).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.payment_history.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ payment_id: 'pay-a' }),
        }),
      );
    });

    it('does not increment invoice when transitioned payment has no invoice_id', async () => {
      mockTx.payments.updateMany.mockResolvedValue({ count: 1 });
      mockTx.payments.findFirst.mockResolvedValue(
        makePayment({ invoice_id: null }),
      );

      await service.applyResolutions(
        [
          {
            payment: makePayment({ invoice_id: null }),
            metadata: {},
            retryCount: 0,
          },
        ],
        [],
        [],
      );

      expect(mockTx.invoices.updateMany).not.toHaveBeenCalled();
    });

    it('marks failed payments and logs the resolution', async () => {
      await service.applyResolutions(
        [],
        [
          {
            payment: makePayment({ id: 'pay-fail', invoice_id: null }),
            metadata: {},
            retryCount: 1,
          },
        ],
        [],
      );

      expect(mockTx.payments.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'pay-fail',
            tenant_id: 't1',
            status: 'pending',
          },
          data: expect.objectContaining({
            status: 'failed',
            metadata: expect.objectContaining({ cleanup_retries: 2 }),
          }),
        }),
      );
      expect(mockPrismaService.payment_history.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ new_status: 'failed' }),
        }),
      );
    });

    it('increments retry count for still-pending payments without logging', async () => {
      await service.applyResolutions(
        [],
        [],
        [
          {
            payment: makePayment({ id: 'pay-pending', invoice_id: null }),
            metadata: { cleanup_retries: 0 },
            retryCount: 0,
          },
        ],
      );

      expect(mockTx.payments.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'pay-pending',
            tenant_id: 't1',
            status: 'pending',
          },
          data: expect.objectContaining({
            metadata: expect.objectContaining({ cleanup_retries: 1 }),
          }),
        }),
      );
      // still-pending payments are not written to payment_history
      expect(mockPrismaService.payment_history.create).not.toHaveBeenCalled();
    });

    it('does not overwrite callback metadata when a still-pending retry loses its status CAS', async () => {
      mockTx.payments.updateMany.mockResolvedValue({ count: 0 });
      mockTx.payments.findFirst.mockResolvedValue(
        makePayment({
          id: 'pay-raced',
          invoice_id: null,
          metadata: { provider_state: 'processing' },
        }),
      );

      await service.applyResolutions(
        [],
        [],
        [
          {
            payment: makePayment({ id: 'pay-raced', invoice_id: null }),
            metadata: { provider_state: 'processing' },
            retryCount: 2,
          },
        ],
      );

      expect(mockTx.payments.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'pay-raced',
          tenant_id: 't1',
          status: 'pending',
        },
        data: {
          metadata: {
            provider_state: 'processing',
            cleanup_retries: 3,
          },
        },
      });
      expect(mockPrismaService.payment_history.create).not.toHaveBeenCalled();
    });
  });

  describe('logResolution', () => {
    it('writes an auto_cleanup payment_history row', async () => {
      await service.logResolution(
        {
          id: 'pay-9',
          tenant_id: 't9',
          payment_reference: 'ref-9',
          payment_method: 'airtel',
        },
        'completed',
        3,
      );

      expect(mockPrismaService.payment_history.create).toHaveBeenCalledWith({
        data: {
          tenant_id: 't9',
          payment_id: 'pay-9',
          action: 'auto_cleanup',
          old_status: 'pending',
          new_status: 'completed',
          notes: 'Cleanup job: airtel ref=ref-9, retries=3',
        },
        // INV-CONTRACT-008: constrain Prisma's RETURNING to an applied column;
        // payment_history.deleted_at is still desired-schema-only.
        select: { id: true },
      });
    });
  });
});
