import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ReconciliationMatchingService } from './reconciliation-matching.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ReconciliationMatchingService', () => {
  let service: ReconciliationMatchingService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      invoices: {
        findFirst: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      payments: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        // Claim-on-apply: by default the payment is unclaimed (count 1).
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: jest.fn().mockImplementation(async (cb: any) =>
        cb({
          payments: prisma.payments,
          invoices: prisma.invoices,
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

    it('queries all outstanding (pending/partial/overdue) invoices for the student', async () => {
      const tx = {
        invoices: { findMany: jest.fn().mockResolvedValue([]) },
      } as any;
      await service.findCandidateInvoicesTx(tx, {
        student_id: 's1',
        status: 'completed',
        tenant_id: 't1',
      });
      expect(tx.invoices.findMany).toHaveBeenCalledWith({
        where: {
          student_id: 's1',
          status: { in: ['pending', 'partial', 'overdue'] },
          tenant_id: 't1',
          // no payment currency -> defaults to USD (also matches null-currency)
          OR: [{ currency: 'USD' }, { currency: null }],
        },
        orderBy: { due_date: 'asc' },
        take: 500,
      });
    });

    it('scopes candidate invoices to the payment currency (no cross-currency)', async () => {
      const tx = {
        invoices: { findMany: jest.fn().mockResolvedValue([]) },
      } as any;
      await service.findCandidateInvoicesTx(tx, {
        student_id: 's1',
        status: 'completed',
        tenant_id: 't1',
        currency: 'KES',
      });
      expect(tx.invoices.findMany).toHaveBeenCalledWith({
        where: {
          student_id: 's1',
          status: { in: ['pending', 'partial', 'overdue'] },
          tenant_id: 't1',
          currency: 'KES',
        },
        orderBy: { due_date: 'asc' },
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
    const makeTx = (totals: Record<string, number>, claimCount = 1) => {
      const paid: Record<string, number> = {};
      return {
        payments: {
          updateMany: jest.fn().mockResolvedValue({ count: claimCount }),
        },
        invoices: {
          updateMany: jest.fn(
            ({
              where,
              data,
            }: {
              where: { id: string };
              data: { amount_paid?: { increment: number } };
            }) => {
              if (data.amount_paid?.increment !== undefined) {
                paid[where.id] =
                  (paid[where.id] ?? 0) + data.amount_paid.increment;
              }
              return Promise.resolve({ count: 1 });
            },
          ),
          findFirst: jest.fn(({ where }: { where: { id: string } }) =>
            Promise.resolve({
              amount_paid: paid[where.id] ?? 0,
              total_amount: totals[where.id],
            }),
          ),
        },
      };
    };

    it('R4-09: credits EVERY invoice (not just the first) when a payment covers multiple', async () => {
      const payment = { id: 'p1', amount: dec(150), currency: 'KES' };
      const candidates = [
        { id: 'i1', total_amount: dec(100), currency: 'KES' },
        { id: 'i2', total_amount: dec(50), currency: 'KES' },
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
      expect(tx.payments.updateMany).toHaveBeenCalledTimes(1);
      expect(tx.payments.updateMany).toHaveBeenCalledWith({
        where: { id: 'p1', tenant_id: 't1', invoice_id: null },
        data: { invoice_id: 'i1' },
      });
      // ...but BOTH invoices are credited (the bug only credited i1). Each credit
      // is an atomic increment followed by a status derived from the post-increment
      // total (i1: 0+100=100/100 → paid; i2: 0+50=50/50 → paid).
      expect(tx.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'i1', tenant_id: 't1' },
        data: { amount_paid: { increment: 100 } },
      });
      expect(tx.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'i1', tenant_id: 't1' },
        data: { status: 'paid' },
      });
      expect(tx.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'i2', tenant_id: 't1' },
        data: { amount_paid: { increment: 50 } },
      });
      expect(tx.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'i2', tenant_id: 't1' },
        data: { status: 'paid' },
      });
      // 2 invoices × (increment + status) = 4 invoice writes.
      expect(tx.invoices.updateMany).toHaveBeenCalledTimes(4);
    });

    it('returns null (no over-report) when the batch claim is lost to a concurrent reconcile', async () => {
      const payment = { id: 'p1', amount: dec(150), currency: 'KES' };
      const candidates = [
        { id: 'i1', total_amount: dec(100), currency: 'KES' },
        { id: 'i2', total_amount: dec(50), currency: 'KES' },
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
        { id: 'i1', total_amount: dec(100), currency: 'KES' },
        { id: 'i2', total_amount: dec(50), currency: 'KES' },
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
        where: { id: 'i1', tenant_id: 't1' },
        data: { amount_paid: { increment: 75 } },
      });
      expect(tx.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'i1', tenant_id: 't1' },
        data: { status: 'partial' },
      });
    });

    it('returns null when payment cannot fully consume any invoice combo', async () => {
      const payment = { id: 'p1', amount: dec(200), currency: 'KES' };
      const candidates = [{ id: 'i1', total_amount: dec(50), currency: 'KES' }];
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
  });

  describe('tryPartialMatch', () => {
    const dec = (n: number) => new Prisma.Decimal(n);

    it('matches when an invoice is larger than the payment', async () => {
      const payment = { id: 'p1', amount: dec(50), currency: 'KES' };
      const candidates = [
        { id: 'i1', total_amount: dec(100), currency: 'KES' },
      ];
      const apply = jest.fn().mockResolvedValue(undefined);
      const result = await service.tryPartialMatch(
        payment,
        candidates,
        't1',
        apply,
      );
      expect(result?.status).toBe('partial');
      expect(result?.matched_invoices).toEqual(['i1']);
      expect(apply).toHaveBeenCalledWith('p1', 'i1', 50, 't1');
      expect(result?.notes).toContain('KES');
    });

    it('uses USD as fallback currency in notes', async () => {
      const payment = { id: 'p1', amount: dec(50), currency: null };
      const candidates = [{ id: 'i1', total_amount: dec(100), currency: null }];
      const apply = jest.fn().mockResolvedValue(undefined);
      const result = await service.tryPartialMatch(
        payment,
        candidates,
        't1',
        apply,
      );
      expect(result?.notes).toContain('USD');
    });

    it('returns null when no invoice is larger than the payment', async () => {
      const payment = { id: 'p1', amount: dec(200), currency: 'KES' };
      const candidates = [
        { id: 'i1', total_amount: dec(100), currency: 'KES' },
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

    it('marks invoice as paid when totals match within tolerance (status from post-increment re-read)', async () => {
      prisma.payments.findFirst.mockResolvedValue({ id: 'p1', amount: 100 });
      prisma.invoices.findFirst
        // initial lookup (pre-increment)
        .mockResolvedValueOnce({ id: 'i1', amount_paid: 0, total_amount: 100 })
        // setInvoiceStatusFromCurrentPaid re-read (POST-increment: 0+100=100)
        .mockResolvedValueOnce({ amount_paid: 100, total_amount: 100 });
      await service.applyPaymentToInvoice('p1', 'i1', 100, 't1');
      expect(prisma.payments.updateMany).toHaveBeenCalledWith({
        where: { id: 'p1', tenant_id: 't1', invoice_id: null },
        data: { invoice_id: 'i1' },
      });
      // The increment is written WITHOUT a status...
      expect(prisma.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'i1', tenant_id: 't1' },
        data: { amount_paid: { increment: 100 } },
      });
      // ...then the status is derived from the re-read post-increment total.
      expect(prisma.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'i1', tenant_id: 't1' },
        data: { status: 'paid' },
      });
    });

    it('R10-09: a concurrent credit that fully pays the invoice ends as paid, not a stale partial', async () => {
      // Two credits race: this one credits 40 of a 100 invoice that ALREADY had
      // 60 applied by a concurrent payment between our initial read and our
      // increment. The OLD code derived status from the stale read (40 of 100 →
      // partial). The fix re-reads after the atomic increment (60+40=100 → paid).
      prisma.payments.findFirst.mockResolvedValue({ id: 'p2', amount: 40 });
      prisma.invoices.findFirst
        // initial lookup still shows the pre-race balance (40 of 100 open: 60 paid)
        .mockResolvedValueOnce({ id: 'i2', amount_paid: 60, total_amount: 100 })
        // post-increment re-read sees the TRUE serialized total: 60+40=100
        .mockResolvedValueOnce({ amount_paid: 100, total_amount: 100 });
      await service.applyPaymentToInvoice('p2', 'i2', 40, 't1');
      expect(prisma.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'i2', tenant_id: 't1' },
        data: { status: 'paid' },
      });
      // Never a stale 'partial'.
      expect(prisma.invoices.updateMany).not.toHaveBeenCalledWith(
        expect.objectContaining({ data: { status: 'partial' } }),
      );
    });

    it('is idempotent: skips the invoice credit when the payment was already applied', async () => {
      prisma.payments.findFirst.mockResolvedValue({ id: 'p1', amount: 100 });
      prisma.invoices.findFirst.mockResolvedValue({
        id: 'i1',
        amount_paid: 0,
        total_amount: 100,
      });
      // Concurrent caller already claimed the payment → updateMany matches 0 rows.
      prisma.payments.updateMany.mockResolvedValue({ count: 0 });
      await service.applyPaymentToInvoice('p1', 'i1', 100, 't1');
      expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
    });

    it('marks invoice as partial when totals do not match', async () => {
      prisma.payments.findFirst.mockResolvedValue({ id: 'p1', amount: 50 });
      prisma.invoices.findFirst
        .mockResolvedValueOnce({ id: 'i1', amount_paid: 0, total_amount: 200 })
        .mockResolvedValueOnce({ amount_paid: 50, total_amount: 200 });
      await service.applyPaymentToInvoice('p1', 'i1', 50, 't1');
      expect(prisma.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'i1', tenant_id: 't1' },
        data: { amount_paid: { increment: 50 } },
      });
      expect(prisma.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'i1', tenant_id: 't1' },
        data: { status: 'partial' },
      });
    });

    it('treats null amount_paid as 0', async () => {
      prisma.payments.findFirst.mockResolvedValue({ id: 'p1', amount: 100 });
      prisma.invoices.findFirst
        .mockResolvedValueOnce({
          id: 'i1',
          amount_paid: null,
          total_amount: 100,
        })
        .mockResolvedValueOnce({ amount_paid: 100, total_amount: 100 });
      await service.applyPaymentToInvoice('p1', 'i1', 100, 't1');
      expect(prisma.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'i1', tenant_id: 't1' },
        data: { amount_paid: { increment: 100 } },
      });
      expect(prisma.invoices.updateMany).toHaveBeenCalledWith({
        where: { id: 'i1', tenant_id: 't1' },
        data: { status: 'paid' },
      });
    });

    it('rejects a client amount larger than the payment (no over-credit)', async () => {
      prisma.payments.findFirst.mockResolvedValue({ id: 'p1', amount: 100 });
      prisma.invoices.findFirst.mockResolvedValue({
        id: 'i1',
        amount_paid: 0,
        total_amount: 5000,
      });
      await expect(
        service.applyPaymentToInvoice('p1', 'i1', 5000, 't1'),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.payments.updateMany).not.toHaveBeenCalled();
      expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
    });

    it('rejects an amount larger than the invoice open balance', async () => {
      prisma.payments.findFirst.mockResolvedValue({ id: 'p1', amount: 100 });
      prisma.invoices.findFirst.mockResolvedValue({
        id: 'i1',
        amount_paid: 80,
        total_amount: 100,
      });
      // balance is 20; a 100 payment may not over-credit a near-settled invoice.
      await expect(
        service.applyPaymentToInvoice('p1', 'i1', 100, 't1'),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
    });

    it('rejects a non-positive amount', async () => {
      prisma.payments.findFirst.mockResolvedValue({ id: 'p1', amount: 100 });
      prisma.invoices.findFirst.mockResolvedValue({
        id: 'i1',
        amount_paid: 0,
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
        where: {
          tenant_id: 't1',
          status: 'completed',
          invoices: { isNot: null },
        },
        take: 25,
        orderBy: { updated_at: 'desc' },
        include: expect.any(Object),
      });
    });
  });
});
