import { ledgerHeadroomMocks } from './ledger-obligation.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';

jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest
    .fn()
    .mockImplementation(async (tx: unknown, args: Record<string, unknown>) =>
      Object.freeze({
        tx,
        tenantId: args.tenantId,
        invoiceId: args.invoiceId,
        actorScope: args.actorScope,
      }),
    ),
  lockAndAssertPaymentRelations: jest.fn().mockResolvedValue(undefined),
  lockFinanceTenantWriter: jest.fn().mockResolvedValue(undefined),
}));
import { ReconciliationMatchingService } from './reconciliation-matching.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ReconciliationMatchingService', () => {
  let service: ReconciliationMatchingService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      ...ledgerHeadroomMocks({}),
      $queryRaw: jest.fn().mockResolvedValue([
        {
          poisoned_invoice_relation: false,
          poisoned_payment_relation: false,
        },
      ]),
      invoices: {
        findFirst: jest.fn(),
        update: jest.fn(),
        // Default the credit increment to 1 row so the count-gated status
        // recompute runs (a 0-row increment = a since-cancelled invoice).
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      payments: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        // Claim-on-apply: by default the payment is unclaimed (count 1).
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      idempotency_keys: {
        create: jest.fn().mockResolvedValue({}),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: jest.fn().mockImplementation(async (cb: any) =>
        cb({
          ...ledgerHeadroomMocks({}),
          $queryRaw: prisma.$queryRaw,
          payments: prisma.payments,
          invoices: prisma.invoices,
          idempotency_keys: prisma.idempotency_keys,
        }),
      ),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReconciliationMatchingService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(ReconciliationMatchingService);
  });

  describe('findCandidateInvoicesTx', () => {
    it('returns [] when payment has no student_id', async () => {
      const tx = { invoices: { findMany: jest.fn() } } as any;
      const result = await service.findCandidateInvoicesTx(tx, {
        student_id: null,
        status: 'completed',
        tenant_id: 't1',
      });
      expect(result).toEqual([]);
      expect(tx.invoices.findMany).not.toHaveBeenCalled();
    });

    it('FR-009: refuses a payment with no recorded currency before reading any candidate', async () => {
      const tx = {
        $queryRaw: jest.fn().mockResolvedValue([
          {
            poisoned_invoice_relation: false,
            poisoned_payment_relation: false,
          },
        ]),
        invoices: { findMany: jest.fn().mockResolvedValue([]) },
      } as any;
      await expect(
        service.findCandidateInvoicesTx(tx, {
          student_id: 's1',
          status: 'completed',
          tenant_id: 't1',
        }),
      ).rejects.toMatchObject({
        code: 'FINANCE.CURRENCY.UNRESOLVED',
        details: { source: 'reconciliation record' },
      });
      expect(tx.invoices.findMany).not.toHaveBeenCalled();
    });

    it('scopes candidate invoices to the payment currency (no cross-currency)', async () => {
      const tx = {
        $queryRaw: jest.fn().mockResolvedValue([
          {
            poisoned_invoice_relation: false,
            poisoned_payment_relation: false,
          },
        ]),
        invoices: { findMany: jest.fn().mockResolvedValue([]) },
      } as any;
      await service.findCandidateInvoicesTx(tx, {
        student_id: 's1',
        status: 'completed',
        tenant_id: 't1',
        currency: 'KES',
      });
      expect(tx.invoices.findMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          student_id: 's1',
          status: { in: ['pending', 'partial', 'overdue'] },
          tenant_id: 't1',
          deleted_at: null,
          // FR-009: exactly the payment's explicit unit. A NULL invoice
          // currency is UNRESOLVED and matches nothing (it is never read as
          // KES), so no payment can settle a debt whose unit was never recorded.
          currency: { equals: 'KES', mode: 'insensitive' },
        }),
        orderBy: [{ due_date: 'asc' }, { id: 'asc' }],
        take: 500,
      });
      const where = tx.invoices.findMany.mock.calls[0][0].where;
      expect(where.OR).toBeUndefined();
    });

    // No currency sweeps up null-currency invoices (FR-009).
    it('does not let a non-default currency match null-currency invoices', async () => {
      const tx = {
        $queryRaw: jest.fn().mockResolvedValue([
          {
            poisoned_invoice_relation: false,
            poisoned_payment_relation: false,
          },
        ]),
        invoices: { findMany: jest.fn().mockResolvedValue([]) },
      } as any;
      await service.findCandidateInvoicesTx(tx, {
        student_id: 's1',
        status: 'completed',
        tenant_id: 't1',
        currency: 'USD',
      });
      expect(tx.invoices.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            currency: { equals: 'USD', mode: 'insensitive' },
          }),
        }),
      );
      const where = tx.invoices.findMany.mock.calls[0][0].where;
      expect(where.OR).toBeUndefined();
    });

    it('cursor-pages every candidate so invoice 501 participates in multi-invoice matching', async () => {
      const firstPage = Array.from({ length: 500 }, (_, index) => ({
        id: `i-${String(index).padStart(3, '0')}`,
        total_amount: new Prisma.Decimal(1),
        amount_paid: new Prisma.Decimal(0),
        currency: 'KES',
      }));
      const finalInvoice = {
        id: 'i-500',
        total_amount: new Prisma.Decimal(1),
        amount_paid: new Prisma.Decimal(0),
        currency: 'KES',
      };
      const findMany = jest
        .fn()
        .mockResolvedValueOnce(firstPage)
        .mockResolvedValueOnce([finalInvoice]);
      const tx = {
        $queryRaw: jest.fn().mockResolvedValue([
          {
            poisoned_invoice_relation: false,
            poisoned_payment_relation: false,
          },
        ]),
        invoices: { findMany },
      } as any;

      const result = await service.findCandidateInvoicesTx(tx, {
        student_id: 's1',
        status: 'completed',
        tenant_id: 't1',
        currency: 'KES',
      });

      expect(result).toHaveLength(501);
      expect(result.at(-1)?.id).toBe('i-500');
      expect(findMany).toHaveBeenCalledTimes(2);
      expect(findMany.mock.calls[1][0]).toMatchObject({
        cursor: { id: firstPage[499].id },
        skip: 1,
        take: 500,
      });
    });
  });

  describe('tryMultipleInvoiceMatch', () => {
    const dec = (n: number) => new Prisma.Decimal(n);

    // A tx mock for the post-increment status flow (R10-09 sibling): creditInvoice
    // first does an atomic `invoices.updateMany {increment}` (claimed → count 1),
    // then setInvoiceStatusFromCurrentPaid re-reads via `invoices.findFirst` and
    // derives the status from the POST-increment amount_paid. We track each
    // invoice's running paid total per id so the re-read reflects the increment,
    // exactly as a real row would — proving the status is never taken from the
    // stale pre-increment read.
    const makeTx = (
      totals: Record<string, number>,
      claimCount = 1,
      startPaid: Record<string, number> = {},
    ) => {
      const paid: Record<string, number> = { ...startPaid };
      return {
        ...ledgerHeadroomMocks({}),
        idempotency_keys: {
          create: jest.fn().mockResolvedValue({}),
          deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        payments: {
          updateMany: jest.fn().mockResolvedValue({ count: claimCount }),
          // metadata.invoice_allocations recording (read-existing + update).
          findFirst: jest.fn().mockResolvedValue({ metadata: null }),
        },
        invoices: {
          updateMany: jest.fn(
            ({
              where,
              data,
            }: {
              where: { id: string };
              data: { amount_paid?: { increment: Prisma.Decimal.Value } };
            }) => {
              if (data.amount_paid?.increment !== undefined) {
                paid[where.id] = new Prisma.Decimal(paid[where.id] ?? 0)
                  .plus(data.amount_paid.increment)
                  .toNumber();
              }
              return Promise.resolve({ count: 1 });
            },
          ),
          findFirst: jest.fn(({ where }: { where: { id: string } }) =>
            Promise.resolve({
              amount_paid: paid[where.id] ?? 0,
              students: { organization_id: 'school-1' },
              total_amount: totals[where.id],
            }),
          ),
        },
      };
    };

    it('R4-09: credits EVERY invoice (not just the first) when a payment covers multiple', async () => {
      const payment = { id: 'p1', amount: dec(150), currency: 'KES' };
      const candidates = [
        {
          id: 'i1',
          total_amount: dec(100),
          amount_paid: dec(0),
          currency: 'KES',
        },
        {
          id: 'i2',
          total_amount: dec(50),
          amount_paid: dec(0),
          currency: 'KES',
        },
      ];
      const tx = makeTx({ i1: 100, i2: 50 });
      const result = await service.tryMultipleInvoiceMatch(
        tx as any,
        payment,
        candidates,
        't1',
      );
      expect(result?.status).toBe('matched');
      expect(result?.matched_invoices).toEqual(['i1', 'i2']);
      // The payment is claimed ONCE for the whole batch...
      expect(tx.payments.updateMany).toHaveBeenNthCalledWith(1, {
        where: {
          id: 'p1',
          tenant_id: 't1',
          invoice_id: null,
          status: 'completed',
          deleted_at: null,
          amount: payment.amount,
          currency: 'KES',
        },
        data: { invoice_id: 'i1' },
      });
      // ...and the allocation metadata write is independently tenant-scoped.
      expect(tx.payments.updateMany).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'p1',
            tenant_id: 't1',
            invoice_id: 'i1',
          }),
        }),
      );
      // ...but BOTH invoices are credited (the bug only credited i1). Each credit
      // is an atomic increment followed by a status derived from the post-increment
      // total (i1: 0+100=100/100 → paid; i2: 0+50=50/50 → paid).
      expect(tx.invoices.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'i1',
          tenant_id: 't1',
          deleted_at: null,
          status: { notIn: ['cancelled', 'void', 'refunded'] },
        },
        data: { amount_paid: { increment: new Prisma.Decimal('100.00') } },
      });
      expect(tx.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'i1', tenant_id: 't1', deleted_at: null },
        data: expect.objectContaining({ status: 'paid' }),
      });
      expect(tx.invoices.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'i2',
          tenant_id: 't1',
          deleted_at: null,
          status: { notIn: ['cancelled', 'void', 'refunded'] },
        },
        data: { amount_paid: { increment: new Prisma.Decimal('50.00') } },
      });
      expect(tx.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'i2', tenant_id: 't1', deleted_at: null },
        data: expect.objectContaining({ status: 'paid' }),
      });
      // 2 invoices × (increment + status) = 4 invoice writes.
      expect(tx.invoices.updateMany).toHaveBeenCalledTimes(4);
    });

    it('returns null (no over-report) when the batch claim is lost to a concurrent reconcile', async () => {
      const payment = { id: 'p1', amount: dec(150), currency: 'KES' };
      const candidates = [
        {
          id: 'i1',
          total_amount: dec(100),
          amount_paid: dec(0),
          currency: 'KES',
        },
        {
          id: 'i2',
          total_amount: dec(50),
          amount_paid: dec(0),
          currency: 'KES',
        },
      ];
      // claimCount 0 → payment already reconciled → credit nothing, report nothing.
      const tx = makeTx({ i1: 100, i2: 50 }, 0);
      const result = await service.tryMultipleInvoiceMatch(
        tx as any,
        payment,
        candidates,
        't1',
      );
      expect(result).toBeNull();
      expect(tx.invoices.updateMany).not.toHaveBeenCalled();
    });

    it('matches when payment fully consumes the first invoice', async () => {
      const payment = { id: 'p1', amount: dec(75), currency: 'KES' };
      const candidates = [
        {
          id: 'i1',
          total_amount: dec(100),
          amount_paid: dec(0),
          currency: 'KES',
        },
        {
          id: 'i2',
          total_amount: dec(50),
          amount_paid: dec(0),
          currency: 'KES',
        },
      ];
      const tx = makeTx({ i1: 100, i2: 50 });
      const result = await service.tryMultipleInvoiceMatch(
        tx as any,
        payment,
        candidates,
        't1',
      );
      // min(75,100)=75 → tempRemaining=0 → exits → matched on i1 (partial credit)
      expect(result?.status).toBe('matched');
      expect(result?.matched_invoices).toEqual(['i1']);
      // 0+75=75 of 100 → partial, derived from the post-increment re-read.
      expect(tx.invoices.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'i1',
          tenant_id: 't1',
          deleted_at: null,
          status: { notIn: ['cancelled', 'void', 'refunded'] },
        },
        data: { amount_paid: { increment: new Prisma.Decimal('75.00') } },
      });
      expect(tx.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'i1', tenant_id: 't1', deleted_at: null },
        data: expect.objectContaining({ status: 'partial' }),
      });
    });

    it('R13-02: allocates against the REMAINING balance of partial invoices, never their full total', async () => {
      // Invoice A: total 1000, already paid 800 → balance 200 (status 'partial').
      // Invoice B: total 300, paid 0 → balance 300.  Summed balance = 500.
      // The OLD code allocated min(1300,1000)=1000 to A (over-crediting it by
      // 800 to amount_paid 1800 on a 1000 invoice) and min(300,300)=300 to B.
      // The fix allocates the balance: 200 to A, 300 to B → 500 applied, 800
      // unmatched → the combo cannot fully consume the 1300 payment → null.
      const payment = { id: 'p1', amount: dec(1300), currency: 'KES' };
      const candidates = [
        {
          id: 'A',
          total_amount: dec(1000),
          amount_paid: dec(800),
          currency: 'KES',
        },
        {
          id: 'B',
          total_amount: dec(300),
          amount_paid: dec(0),
          currency: 'KES',
        },
      ];
      const tx = makeTx({ A: 1000, B: 300 }, 1, { A: 800 });
      const result = await service.tryMultipleInvoiceMatch(
        tx as any,
        payment,
        candidates,
        't1',
      );
      // 1300 - (200 + 300) = 800 still unallocated → not within 0.01 → null.
      expect(result).toBeNull();
      // Nothing is credited, and crucially A is NEVER incremented by 1000.
      expect(tx.payments.updateMany).not.toHaveBeenCalled();
      expect(tx.invoices.updateMany).not.toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'A',
            tenant_id: 't1',
            status: { notIn: ['cancelled', 'void', 'refunded'] },
          },
          data: { amount_paid: { increment: new Prisma.Decimal('1000.00') } },
        }),
      );
    });

    it('R13-02: a payment that exactly covers both partial balances credits each its balance (no over-credit)', async () => {
      // A balance 200, B balance 300; a 500 payment exactly clears both balances.
      const payment = { id: 'p1', amount: dec(500), currency: 'KES' };
      const candidates = [
        {
          id: 'A',
          total_amount: dec(1000),
          amount_paid: dec(800),
          currency: 'KES',
        },
        {
          id: 'B',
          total_amount: dec(300),
          amount_paid: dec(0),
          currency: 'KES',
        },
      ];
      const tx = makeTx({ A: 1000, B: 300 }, 1, { A: 800 });
      const result = await service.tryMultipleInvoiceMatch(
        tx as any,
        payment,
        candidates,
        't1',
      );
      expect(result?.status).toBe('matched');
      expect(result?.matched_invoices).toEqual(['A', 'B']);
      // A is credited its REMAINING balance (200), driving paid 800→1000 = paid;
      // never the full 1000 total. B is credited its full 300.
      expect(tx.invoices.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'A',
          tenant_id: 't1',
          deleted_at: null,
          status: { notIn: ['cancelled', 'void', 'refunded'] },
        },
        data: { amount_paid: { increment: new Prisma.Decimal('200.00') } },
      });
      expect(tx.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'A', tenant_id: 't1', deleted_at: null },
        data: expect.objectContaining({ status: 'paid' }),
      });
      expect(tx.invoices.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'B',
          tenant_id: 't1',
          deleted_at: null,
          status: { notIn: ['cancelled', 'void', 'refunded'] },
        },
        data: { amount_paid: { increment: new Prisma.Decimal('300.00') } },
      });
    });

    it('R13-02: skips a fully-paid (zero-balance) candidate entirely', async () => {
      // A is already fully paid (balance 0) — it must contribute nothing and be
      // skipped; only B (balance 100) is allocated.
      const payment = { id: 'p1', amount: dec(100), currency: 'KES' };
      const candidates = [
        {
          id: 'A',
          total_amount: dec(500),
          amount_paid: dec(500),
          currency: 'KES',
        },
        {
          id: 'B',
          total_amount: dec(100),
          amount_paid: dec(0),
          currency: 'KES',
        },
      ];
      const tx = makeTx({ A: 500, B: 100 }, 1, { A: 500 });
      const result = await service.tryMultipleInvoiceMatch(
        tx as any,
        payment,
        candidates,
        't1',
      );
      expect(result?.status).toBe('matched');
      expect(result?.matched_invoices).toEqual(['B']);
      // A (zero balance) is never credited.
      expect(tx.invoices.updateMany).not.toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'A', tenant_id: 't1' } }),
      );
      expect(tx.invoices.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'B',
          tenant_id: 't1',
          deleted_at: null,
          status: { notIn: ['cancelled', 'void', 'refunded'] },
        },
        data: { amount_paid: { increment: new Prisma.Decimal('100.00') } },
      });
    });

    it('returns null when payment cannot fully consume any invoice combo', async () => {
      const payment = { id: 'p1', amount: dec(200), currency: 'KES' };
      const candidates = [
        {
          id: 'i1',
          total_amount: dec(50),
          amount_paid: dec(0),
          currency: 'KES',
        },
      ];
      const tx = makeTx({ i1: 50 });
      const result = await service.tryMultipleInvoiceMatch(
        tx as any,
        payment,
        candidates,
        't1',
      );
      // 200 - 50 = 150 left → not within 0.01 → null
      expect(result).toBeNull();
      expect(tx.payments.updateMany).not.toHaveBeenCalled();
    });

    it('handles empty candidates', async () => {
      const payment = { id: 'p1', amount: dec(100), currency: 'KES' };
      const tx = makeTx({});
      const result = await service.tryMultipleInvoiceMatch(
        tx as any,
        payment,
        [],
        't1',
      );
      expect(result).toBeNull();
    });

    it('never allocates a payment across a different-currency candidate', async () => {
      const payment = { id: 'p1', amount: dec(100), currency: 'KES' };
      const tx = makeTx({ usd: 100 });

      const result = await service.tryMultipleInvoiceMatch(
        tx as any,
        payment,
        [
          {
            id: 'usd',
            total_amount: dec(100),
            amount_paid: dec(0),
            currency: 'USD',
          },
        ],
        't1',
      );

      expect(result).toBeNull();
      expect(tx.payments.updateMany).not.toHaveBeenCalled();
      expect(tx.invoices.updateMany).not.toHaveBeenCalled();
    });

    it('does not treat an unallocated one-cent remainder as a full match', async () => {
      const payment = { id: 'p1', amount: dec(100.01), currency: 'KES' };
      const tx = makeTx({ i1: 100 });

      const result = await service.tryMultipleInvoiceMatch(
        tx as any,
        payment,
        [
          {
            id: 'i1',
            total_amount: dec(100),
            amount_paid: dec(0),
            currency: 'KES',
          },
        ],
        't1',
      );

      expect(result).toBeNull();
      expect(tx.payments.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('tryPartialMatch', () => {
    const dec = (n: number) => new Prisma.Decimal(n);

    it('matches when an invoice is larger than the payment', async () => {
      const payment = { id: 'p1', amount: dec(50), currency: 'KES' };
      const candidates = [
        {
          id: 'i1',
          total_amount: dec(100),
          amount_paid: dec(0),
          currency: 'KES',
        },
      ];
      const apply = jest.fn().mockResolvedValue(true);
      const result = await service.tryPartialMatch(
        payment,
        candidates,
        't1',
        apply,
      );
      expect(result?.status).toBe('partial');
      expect(result?.matched_invoices).toEqual(['i1']);
      expect(apply).toHaveBeenCalledWith('p1', 'i1', '50.00', 't1');
      expect(result?.notes).toContain('KES');
    });

    it('FR-009: refuses a partial match when neither side recorded a currency (no KES fallback)', async () => {
      const payment = { id: 'p1', amount: dec(50), currency: null };
      const candidates = [
        {
          id: 'i1',
          total_amount: dec(100),
          amount_paid: dec(0),
          currency: null,
        },
      ];
      const apply = jest.fn().mockResolvedValue(true);
      await expect(
        service.tryPartialMatch(payment, candidates, 't1', apply),
      ).rejects.toMatchObject({ code: 'FINANCE.CURRENCY.UNRESOLVED' });
      expect(apply).not.toHaveBeenCalled();
    });

    it('names the recorded currency in the partial-match notes', async () => {
      const payment = { id: 'p1', amount: dec(50), currency: 'UGX' };
      const candidates = [
        {
          id: 'i1',
          total_amount: dec(100),
          amount_paid: dec(0),
          currency: 'UGX',
        },
      ];
      const apply = jest.fn().mockResolvedValue(true);
      const result = await service.tryPartialMatch(
        payment,
        candidates,
        't1',
        apply,
      );
      expect(result?.notes).toContain('UGX');
      expect(result?.notes).not.toContain('KES');
    });

    it('returns null when no invoice is larger than the payment', async () => {
      const payment = { id: 'p1', amount: dec(200), currency: 'KES' };
      const candidates = [
        {
          id: 'i1',
          total_amount: dec(100),
          amount_paid: dec(0),
          currency: 'KES',
        },
      ];
      const apply = jest.fn();
      const result = await service.tryPartialMatch(
        payment,
        candidates,
        't1',
        apply,
      );
      expect(result).toBeNull();
      expect(apply).not.toHaveBeenCalled();
    });

    it('R13-02: skips a partial candidate whose remaining balance cannot absorb the payment (never applies over the balance)', async () => {
      // Invoice total 100, already paid 60 → balance 40 (status 'partial').
      // Payment 50. The OLD code selected on total (100 > 50) and applied the
      // full 50, which exceeds the 40 balance → validateReconcileAmount throws
      // and aborts the whole engine transaction. The fix selects on remaining
      // balance (40 - 50 < 0 → no match) → returns null so the engine's
      // overpayment/flag step handles the surplus instead of hard-failing.
      const payment = { id: 'p1', amount: dec(50), currency: 'KES' };
      const candidates = [
        {
          id: 'i1',
          total_amount: dec(100),
          amount_paid: dec(60),
          currency: 'KES',
        },
      ];
      const apply = jest.fn();
      const result = await service.tryPartialMatch(
        payment,
        candidates,
        't1',
        apply,
      );
      expect(result).toBeNull();
      expect(apply).not.toHaveBeenCalled();
    });

    it('R13-02: matches a partial candidate whose remaining balance still fully absorbs the payment', async () => {
      // Invoice total 500, already paid 100 → balance 400 (status 'partial').
      // Payment 50 fits within the 400 balance → apply 50, safe under
      // validateReconcileAmount.
      const payment = { id: 'p1', amount: dec(50), currency: 'KES' };
      const candidates = [
        {
          id: 'i1',
          total_amount: dec(500),
          amount_paid: dec(100),
          currency: 'KES',
        },
      ];
      const apply = jest.fn().mockResolvedValue(true);
      const result = await service.tryPartialMatch(
        payment,
        candidates,
        't1',
        apply,
      );
      expect(result?.status).toBe('partial');
      expect(result?.matched_invoices).toEqual(['i1']);
      expect(apply).toHaveBeenCalledWith('p1', 'i1', '50.00', 't1');
    });

    it('does not report a partial match when the payment was already claimed', async () => {
      const payment = { id: 'p1', amount: dec(50), currency: 'KES' };
      const candidates = [
        {
          id: 'i1',
          total_amount: dec(100),
          amount_paid: dec(0),
          currency: 'KES',
        },
      ];
      const result = await service.tryPartialMatch(
        payment,
        candidates,
        't1',
        jest.fn().mockResolvedValue(false),
      );

      expect(result).toEqual(
        expect.objectContaining({
          status: 'flagged',
          matched_invoices: [],
          confidence: 0,
        }),
      );
    });

    it('never partially applies a payment to a different-currency candidate', async () => {
      const payment = { id: 'p1', amount: dec(50), currency: 'KES' };
      const apply = jest.fn();

      const result = await service.tryPartialMatch(
        payment,
        [
          {
            id: 'usd',
            total_amount: dec(100),
            amount_paid: dec(0),
            currency: 'USD',
          },
        ],
        't1',
        apply,
      );

      expect(result).toBeNull();
      expect(apply).not.toHaveBeenCalled();
    });

    it('does not allow a one-cent overage through the partial-fit check', async () => {
      const apply = jest.fn();
      const result = await service.tryPartialMatch(
        { id: 'p1', amount: dec(50.01), currency: 'KES' },
        [
          {
            id: 'i1',
            total_amount: dec(50),
            amount_paid: dec(0),
            currency: 'KES',
          },
        ],
        't1',
        apply,
      );

      expect(result).toBeNull();
      expect(apply).not.toHaveBeenCalled();
    });
  });

  describe('applyPaymentToInvoice', () => {
    it('throws ForbiddenException when no tenantId', async () => {
      await expect(
        service.applyPaymentToInvoice('p1', 'i1', 100, ''),
      ).rejects.toThrow(ForbiddenException);
    });

    it('throws NotFoundException when payment not found', async () => {
      prisma.payments.findFirst.mockResolvedValue(null);
      await expect(
        service.applyPaymentToInvoice('p1', 'i1', 100, 't1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws NotFoundException when invoice not found', async () => {
      prisma.payments.findFirst.mockResolvedValue({ id: 'p1' });
      prisma.invoices.findFirst.mockResolvedValue(null);
      await expect(
        service.applyPaymentToInvoice('p1', 'i1', 100, 't1'),
      ).rejects.toThrow(NotFoundException);
    });

    it.each(['cancelled', 'void', 'refunded', 'CANCELLED'])(
      'refuses to reconcile a %s (written-off) invoice — no resurrection of the write-off',
      async (status) => {
        prisma.payments.findFirst.mockResolvedValue({
          id: 'p1',
          currency: 'KES',
          amount: 1000,
        });
        prisma.invoices.findFirst.mockResolvedValue({
          id: 'i1',
          currency: 'KES',
          amount_paid: 0,
          students: { organization_id: 'school-1' },
          total_amount: 1000,
          status,
        });
        await expect(
          service.applyPaymentToInvoice('p1', 'i1', 1000, 't1'),
        ).rejects.toThrow(BadRequestException);
        // the payment is NOT claimed and the invoice is NOT credited
        expect(prisma.payments.updateMany).not.toHaveBeenCalled();
        expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
      },
    );

    it('throws to roll back the payment claim when the invoice races a concurrent cancel', async () => {
      // Pre-read is non-terminal (passes the fast-fail), but a concurrent cancel
      // commits before the atomic increment, so the terminal-filtered increment
      // matches 0 rows. The status recompute MUST be skipped — running it on a
      // 0-row increment would recompute 'pending' and resurrect the write-off.
      prisma.payments.findFirst.mockResolvedValue({
        id: 'p1',
        currency: 'KES',
        amount: 500,
      });
      prisma.invoices.findFirst.mockResolvedValue({
        id: 'i1',
        currency: 'KES',
        amount_paid: 0,
        students: { organization_id: 'school-1' },
        total_amount: 1000,
        status: 'pending',
      });
      prisma.invoices.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.applyPaymentToInvoice('p1', 'i1', 500, 't1'),
      ).rejects.toBeInstanceOf(ConflictException);

      const statusWrite = prisma.invoices.updateMany.mock.calls.find(
        (c: [{ data?: { status?: unknown } }]) =>
          c[0].data?.status !== undefined,
      );
      expect(statusWrite).toBeUndefined();
    });

    it('marks invoice as paid when totals match within tolerance (status from post-increment re-read)', async () => {
      prisma.payments.findFirst.mockResolvedValue({
        id: 'p1',
        currency: 'KES',
        amount: 100,
      });
      prisma.invoices.findFirst
        // initial lookup (pre-increment)
        .mockResolvedValueOnce({
          id: 'i1',
          currency: 'KES',
          amount_paid: 0,
          students: { organization_id: 'school-1' },
          total_amount: 100,
        })
        // setInvoiceStatusFromCurrentPaid re-read (POST-increment: 0+100=100)
        .mockResolvedValueOnce({
          amount_paid: 100,
          students: { organization_id: 'school-1' },
          total_amount: 100,
        });
      await service.applyPaymentToInvoice('p1', 'i1', 100, 't1');
      expect(prisma.payments.updateMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          id: 'p1',
          tenant_id: 't1',
          status: 'completed',
          invoice_id: null,
          deleted_at: null,
          amount: 100,
        }),
        data: { invoice_id: 'i1' },
      });
      // The increment is written WITHOUT a status...
      expect(prisma.invoices.updateMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          id: 'i1',
          tenant_id: 't1',
          status: { notIn: ['cancelled', 'void', 'refunded'] },
        }),
        data: { amount_paid: { increment: new Prisma.Decimal('100.00') } },
      });
      // ...then the status is derived from the re-read post-increment total.
      expect(prisma.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'i1', tenant_id: 't1', deleted_at: null },
        data: expect.objectContaining({ status: 'paid' }),
      });
    });

    it('R10-09: a concurrent credit that fully pays the invoice ends as paid, not a stale partial', async () => {
      // Two credits race: this one credits 40 of a 100 invoice that ALREADY had
      // 60 applied by a concurrent payment between our initial read and our
      // increment. The OLD code derived status from the stale read (40 of 100 →
      // partial). The fix re-reads after the atomic increment (60+40=100 → paid).
      prisma.payments.findFirst.mockResolvedValue({
        id: 'p2',
        currency: 'KES',
        amount: 40,
      });
      prisma.invoices.findFirst
        // initial lookup still shows the pre-race balance (40 of 100 open: 60 paid)
        .mockResolvedValueOnce({
          id: 'i2',
          currency: 'KES',
          amount_paid: 60,
          students: { organization_id: 'school-1' },
          total_amount: 100,
        })
        // post-increment re-read sees the TRUE serialized total: 60+40=100
        .mockResolvedValueOnce({
          amount_paid: 100,
          students: { organization_id: 'school-1' },
          total_amount: 100,
        });
      await service.applyPaymentToInvoice('p2', 'i2', 40, 't1');
      expect(prisma.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'i2', tenant_id: 't1', deleted_at: null },
        data: expect.objectContaining({ status: 'paid' }),
      });
      // Never a stale 'partial'.
      expect(prisma.invoices.updateMany).not.toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'partial' }),
        }),
      );
    });

    it('is idempotent: skips the invoice credit when the payment was already applied', async () => {
      prisma.payments.findFirst.mockResolvedValue({
        id: 'p1',
        currency: 'KES',
        amount: 100,
      });
      prisma.invoices.findFirst.mockResolvedValue({
        id: 'i1',
        currency: 'KES',
        amount_paid: 0,
        students: { organization_id: 'school-1' },
        total_amount: 100,
      });
      // Concurrent caller already claimed the payment → updateMany matches 0 rows.
      prisma.payments.updateMany.mockResolvedValue({ count: 0 });
      await service.applyPaymentToInvoice('p1', 'i1', 100, 't1');
      expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
    });

    it('marks invoice as partial when totals do not match', async () => {
      prisma.payments.findFirst.mockResolvedValue({
        id: 'p1',
        currency: 'KES',
        amount: 50,
      });
      prisma.invoices.findFirst
        .mockResolvedValueOnce({
          id: 'i1',
          currency: 'KES',
          amount_paid: 0,
          students: { organization_id: 'school-1' },
          total_amount: 200,
        })
        .mockResolvedValueOnce({
          amount_paid: 50,
          students: { organization_id: 'school-1' },
          total_amount: 200,
        });
      await service.applyPaymentToInvoice('p1', 'i1', 50, 't1');
      expect(prisma.invoices.updateMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          id: 'i1',
          tenant_id: 't1',
          status: { notIn: ['cancelled', 'void', 'refunded'] },
        }),
        data: { amount_paid: { increment: new Prisma.Decimal('50.00') } },
      });
      expect(prisma.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'i1', tenant_id: 't1', deleted_at: null },
        data: expect.objectContaining({ status: 'partial' }),
      });
    });

    it('treats null amount_paid as 0', async () => {
      prisma.payments.findFirst.mockResolvedValue({
        id: 'p1',
        currency: 'KES',
        amount: 100,
      });
      prisma.invoices.findFirst
        .mockResolvedValueOnce({
          id: 'i1',
          currency: 'KES',
          amount_paid: null,
          students: { organization_id: 'school-1' },
          total_amount: 100,
        })
        .mockResolvedValueOnce({
          amount_paid: 100,
          students: { organization_id: 'school-1' },
          total_amount: 100,
        });
      await service.applyPaymentToInvoice('p1', 'i1', 100, 't1');
      expect(prisma.invoices.updateMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          id: 'i1',
          tenant_id: 't1',
          status: { notIn: ['cancelled', 'void', 'refunded'] },
        }),
        data: { amount_paid: { increment: new Prisma.Decimal('100.00') } },
      });
      expect(prisma.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'i1', tenant_id: 't1', deleted_at: null },
        data: expect.objectContaining({ status: 'paid' }),
      });
    });

    it('rejects a client amount larger than the payment (no over-credit)', async () => {
      prisma.payments.findFirst.mockResolvedValue({
        id: 'p1',
        currency: 'KES',
        amount: 100,
      });
      prisma.invoices.findFirst.mockResolvedValue({
        id: 'i1',
        currency: 'KES',
        amount_paid: 0,
        students: { organization_id: 'school-1' },
        total_amount: 5000,
      });
      await expect(
        service.applyPaymentToInvoice('p1', 'i1', 5000, 't1'),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.payments.updateMany).not.toHaveBeenCalled();
      expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
    });

    it('rejects an amount larger than the invoice open balance', async () => {
      prisma.payments.findFirst.mockResolvedValue({
        id: 'p1',
        currency: 'KES',
        amount: 100,
      });
      prisma.invoices.findFirst.mockResolvedValue({
        id: 'i1',
        currency: 'KES',
        amount_paid: 80,
        students: { organization_id: 'school-1' },
        total_amount: 100,
      });
      // balance is 20; a 100 payment may not over-credit a near-settled invoice.
      await expect(
        service.applyPaymentToInvoice('p1', 'i1', 100, 't1'),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
    });

    it('rejects a non-positive amount', async () => {
      prisma.payments.findFirst.mockResolvedValue({
        id: 'p1',
        currency: 'KES',
        amount: 100,
      });
      prisma.invoices.findFirst.mockResolvedValue({
        id: 'i1',
        currency: 'KES',
        amount_paid: 0,
        students: { organization_id: 'school-1' },
        total_amount: 100,
      });
      await expect(
        service.applyPaymentToInvoice('p1', 'i1', 0, 't1'),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('getHistory', () => {
    it('returns empty when no tenantId', async () => {
      const result = await service.getHistory('', 10);
      expect(result).toEqual([]);
      expect(prisma.payments.findMany).not.toHaveBeenCalled();
    });

    it('queries completed payments with linked invoices', async () => {
      prisma.payments.findMany.mockResolvedValue([{ id: 'p1' }]);
      const result = await service.getHistory('t1', 25);
      expect(result).toEqual([{ id: 'p1' }]);
      expect(prisma.payments.findMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          tenant_id: 't1',
          status: 'completed',
          // Soft-deleted/voided payments excluded from reconciliation history.
          deleted_at: null,
          invoices: { isNot: null },
        }),
        take: 25,
        orderBy: { updated_at: 'desc' },
        include: expect.any(Object),
      });
    });
  });
});
