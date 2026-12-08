import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PaymentInstallmentsService } from './payment-installments.service';
import { ledgerHeadroomMocks } from './ledger-obligation.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { lockAndAssertPaymentPlanRelations } from './finance-exact-payment-plan-guard.helper';
import { lockAndAssertInvoiceRelations } from './finance-exact-relation-guard.helper';

jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest.fn().mockResolvedValue(undefined),
  lockAndAssertPaymentRelations: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./finance-exact-payment-plan-guard.helper', () => ({
  lockAndAssertPaymentPlanRelations: jest.fn(),
}));

const mockLockAndAssertPaymentPlanRelations = jest.mocked(
  lockAndAssertPaymentPlanRelations,
);

const retainInvoiceLock = (
  tx: Parameters<typeof lockAndAssertInvoiceRelations>[0],
  args: Parameters<typeof lockAndAssertInvoiceRelations>[1],
): ReturnType<typeof lockAndAssertInvoiceRelations> =>
  Promise.resolve(
    Object.freeze({
      tenantId: args.tenantId,
      invoiceId: args.invoiceId,
      tx,
      actorScope: args.actorScope,
    }) as Awaited<ReturnType<typeof lockAndAssertInvoiceRelations>>,
  );

describe('PaymentInstallmentsService', () => {
  let service: PaymentInstallmentsService;
  const userId = 'user-1';
  const tenantId = 'tenant-1';

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    payment_plans: {
      findMany: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    payment_installments: {
      findFirst: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    payments: { create: jest.fn() },
    invoices: {
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
    tenants: { findUnique: jest.fn() },
    $executeRaw: jest.fn(),
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  };

  // Keep the transaction client distinguishable from root Prisma: a row lock
  // issued outside the interactive transaction is released immediately and
  // cannot serialize the subsequent installment reads/writes.
  const mockTx = {
    ...ledgerHeadroomMocks({}),
    payment_plans: mockPrisma.payment_plans,
    payment_installments: mockPrisma.payment_installments,
    payments: mockPrisma.payments,
    invoices: mockPrisma.invoices,
    $executeRaw: mockPrisma.$executeRaw,
    $queryRaw: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    jest
      .mocked(lockAndAssertInvoiceRelations)
      .mockImplementation(retainInvoiceLock);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentInstallmentsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(PaymentInstallmentsService);
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
    // Default tenant timezone = EAT (UTC+3) for the @db.Date write assertions.
    mockPrisma.tenants.findUnique.mockResolvedValue({
      timezone: 'Africa/Nairobi',
    });
    mockPrisma.$executeRaw.mockResolvedValue(0);
    // Keep the legacy pre-transaction lookup primed: the RED proof restores the
    // old service while retaining this regression suite.
    mockPrisma.payment_plans.findFirst.mockResolvedValue({ id: 'plan-1' });
    mockTx.$queryRaw.mockReset();
    mockLockAndAssertPaymentPlanRelations.mockReset().mockResolvedValue({
      id: 'plan-1',
      status: 'active',
      invoice_id: null,
      student_id: 'student-1',
      currency: 'KES',
      organization_id: null,
    });
    mockPrisma.payments.create.mockImplementation(({ data }) =>
      Promise.resolve(data),
    );
    mockPrisma.invoices.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.payment_plans.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.payment_plans.count.mockResolvedValue(1);
    mockPrisma.payment_plans.groupBy.mockResolvedValue([
      { status: 'active', _count: { _all: 1 } },
    ]);
    mockPrisma.invoices.findFirst.mockResolvedValue({
      amount_paid: 0,
      total_amount: 500,
      students: { organization_id: 'school-1' },
      currency: 'KES',
      status: 'pending',
    });
    mockPrisma.$transaction.mockImplementation((work) =>
      Array.isArray(work) ? Promise.all(work) : work(mockTx),
    );
  });

  describe('findDetailedPlans', () => {
    beforeEach(() => {
      mockTx.$queryRaw
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([
          { generation: 'd41d8cd98f00b204e9800998ecf8427e' },
        ]);
    });

    it('scopes to the caller tenant and maps student + installments', async () => {
      mockPrisma.payment_plans.findMany.mockResolvedValue([
        {
          id: 'plan-1',
          tenant_id: tenantId,
          invoice_id: null,
          invoices: null,
          student_id: 'student-1',
          total_amount: 1000,
          currency: 'UGX',
          installments_count: 1,
          frequency: 'monthly',
          status: 'active',
          students: {
            first_name: 'Ada',
            last_name: 'Obi',
            admission_number: 'A-1',
          },
          payment_installments: [
            {
              id: 'inst-1',
              tenant_id: tenantId,
              payment_plan_id: 'plan-1',
              installment_number: 1,
              amount: 1000,
              due_date: new Date('2026-01-01'),
              status: 'pending',
              paid_date: null,
            },
          ],
        },
      ]);

      const result = await service.findDetailedPlans(userId);

      expect(mockPrisma.payment_plans.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: tenantId,
            deleted_at: null,
            AND: expect.arrayContaining([
              { students: { is: { tenant_id: tenantId } } },
            ]),
          }),
          take: 21,
          include: expect.objectContaining({
            payment_installments: expect.objectContaining({
              where: { tenant_id: tenantId, deleted_at: null },
            }),
          }),
        }),
      );
      expect(result.data[0]).toMatchObject({
        id: 'plan-1',
        total_amount: '1000.00',
        currency: 'UGX',
        student: { first_name: 'Ada', admission_number: 'A-1' },
      });
      expect(result.data[0].installments[0]).toMatchObject({
        id: 'inst-1',
        amount: '1000.00',
        status: 'pending',
      });
      expect(result.meta).toEqual({
        total: 1,
        limit: 20,
        hasMore: false,
        nextCursor: null,
        generation: 'd41d8cd98f00b204e9800998ecf8427e',
        statusCounts: { active: 1 },
      });
    });

    it('returns an empty page when the caller has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      expect(await service.findDetailedPlans(userId)).toEqual({
        data: [],
        meta: {
          total: 0,
          limit: 20,
          hasMore: false,
          nextCursor: null,
          generation: 'd41d8cd98f00b204e9800998ecf8427e',
          statusCounts: {},
        },
      });
      expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
      expect(mockPrisma.payment_plans.findMany).not.toHaveBeenCalled();
    });

    it('repairs a fully-paid active plan before returning its detailed status', async () => {
      const plan = {
        id: 'plan-1',
        tenant_id: tenantId,
        invoice_id: null,
        invoices: null,
        student_id: 'student-1',
        total_amount: 1000,
        currency: 'KES',
        installments_count: 1,
        frequency: 'monthly',
        status: 'active',
        students: {
          first_name: 'Ada',
          last_name: 'Obi',
          admission_number: 'A-1',
        },
        payment_installments: [
          {
            id: 'inst-1',
            tenant_id: tenantId,
            payment_plan_id: 'plan-1',
            installment_number: 1,
            amount: 1000,
            due_date: new Date('2026-01-01'),
            status: 'paid',
            paid_date: new Date('2026-01-01'),
          },
        ],
      };
      mockPrisma.$executeRaw.mockImplementationOnce((query) => {
        plan.status = 'completed';
        return Promise.resolve(query ? 1 : 0);
      });
      mockPrisma.payment_plans.findMany.mockImplementationOnce(() =>
        Promise.resolve([plan]),
      );

      const result = await service.findDetailedPlans(userId);

      expect(result.data[0].status).toBe('completed');
      const query = mockPrisma.$executeRaw.mock.calls[0][0];
      const sql = query.strings.join('?');
      expect(sql).toContain('UPDATE public.payment_plans AS p');
      expect(sql).toContain("p.status = 'active'");
      expect(sql).toContain("i.status IS DISTINCT FROM 'paid'");
      expect(query.values.every((value) => value === tenantId)).toBe(true);
      expect(query.values.length).toBeGreaterThanOrEqual(3);
      expect(mockPrisma.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
        mockPrisma.payment_plans.findMany.mock.invocationCallOrder[0],
      );
      expect(mockTx.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
        mockPrisma.$executeRaw.mock.invocationCallOrder[0],
      );
    });
  });

  describe('markInstallmentPaid', () => {
    it('creates one completed payment, links it, and credits the associated invoice atomically', async () => {
      mockLockAndAssertPaymentPlanRelations.mockResolvedValue({
        id: 'plan-1',
        status: 'active',
        invoice_id: 'invoice-1',
        student_id: 'student-1',
        currency: 'KES',
        organization_id: null,
      });
      mockPrisma.payment_installments.findFirst.mockResolvedValue({
        id: 'inst-1',
        amount: 500,
        due_date: new Date('2026-01-01'),
        status: 'pending',
        paid_date: null,
        payment_id: null,
      });
      mockPrisma.payment_installments.update.mockImplementation(({ data }) =>
        Promise.resolve({
          id: 'inst-1',
          amount: 500,
          due_date: new Date('2026-01-01'),
          status: data.status,
          paid_date: data.paid_date,
          payment_id: data.payment_id,
        }),
      );
      mockPrisma.payment_installments.count.mockResolvedValue(1);

      const result = await service.markInstallmentPaid(
        userId,
        'plan-1',
        'inst-1',
      );

      expect(mockPrisma.payments.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          id: 'inst-1',
          tenant_id: tenantId,
          student_id: 'student-1',
          invoice_id: 'invoice-1',
          amount: 500,
          currency: 'KES',
          payment_method: 'manual_installment',
          status: 'completed',
          processed_by: userId,
        }),
      });
      expect(mockPrisma.payment_installments.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ payment_id: 'inst-1' }),
        }),
      );
      expect(mockPrisma.invoices.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'invoice-1',
            tenant_id: tenantId,
          }),
          // R122: the credit is a Prisma.Decimal, not a JS float (INV-MONEY).
          data: { amount_paid: { increment: new Prisma.Decimal(500) } },
        }),
      );
      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
      expect(result).toMatchObject({
        id: 'inst-1',
        amount: '500.00',
        currency: 'KES',
      });
    });

    it('still records canonical cash when a plan has no invoice to credit', async () => {
      mockPrisma.payment_installments.findFirst.mockResolvedValue({
        id: 'inst-1',
        amount: 500,
        due_date: new Date('2026-01-01'),
        status: 'pending',
        paid_date: null,
        payment_id: null,
      });
      mockPrisma.payment_installments.update.mockResolvedValue({
        id: 'inst-1',
        amount: 500,
        due_date: new Date('2026-01-01'),
        status: 'paid',
        paid_date: new Date('2026-01-01'),
        payment_id: 'inst-1',
      });
      mockPrisma.payment_installments.count.mockResolvedValue(1);

      await service.markInstallmentPaid(userId, 'plan-1', 'inst-1');

      expect(mockPrisma.payments.create).toHaveBeenCalledTimes(1);
      expect(mockPrisma.invoices.updateMany).not.toHaveBeenCalled();
    });

    it('proves the exact tenant-scoped parent before inspecting an installment', async () => {
      mockPrisma.payment_installments.findFirst.mockResolvedValue({
        id: 'inst-1',
        amount: 500,
      });
      mockPrisma.payment_installments.update.mockResolvedValue({
        id: 'inst-1',
        amount: 500,
        due_date: new Date('2026-01-01'),
        status: 'paid',
        paid_date: new Date('2026-06-30'),
      });
      mockPrisma.payment_installments.count.mockResolvedValue(1);

      await service.markInstallmentPaid(userId, 'plan-1', 'inst-1');

      expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
      expect(mockLockAndAssertPaymentPlanRelations).toHaveBeenCalledWith(
        mockTx,
        expect.objectContaining({
          tenantId,
          planId: 'plan-1',
          context: 'Installment settlement plan',
        }),
      );
      expect(
        mockLockAndAssertPaymentPlanRelations.mock.invocationCallOrder[0],
      ).toBeLessThan(
        mockPrisma.payment_installments.findFirst.mock.invocationCallOrder[0],
      );
      expect(
        mockPrisma.payment_installments.findFirst.mock.calls[0][0].where,
      ).toEqual({
        id: 'inst-1',
        tenant_id: tenantId,
        payment_plan_id: 'plan-1',
        deleted_at: null,
      });
    });

    it('marks the installment paid and completes the plan when none remain open', async () => {
      mockPrisma.payment_installments.findFirst.mockResolvedValue({
        id: 'inst-1',
        amount: 500,
      });
      mockPrisma.payment_installments.update.mockResolvedValue({
        id: 'inst-1',
        amount: 500,
        due_date: new Date('2026-01-01'),
        status: 'paid',
        paid_date: new Date('2026-06-30'),
      });
      mockPrisma.payment_installments.count.mockResolvedValue(0);

      const result = await service.markInstallmentPaid(
        userId,
        'plan-1',
        'inst-1',
      );

      expect(mockPrisma.payment_installments.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'inst-1',
            tenant_id: tenantId,
            payment_plan_id: 'plan-1',
          },
          data: expect.objectContaining({ status: 'paid' }),
        }),
      );
      expect(mockPrisma.payment_plans.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'completed' }),
        }),
      );
      expect(result).toMatchObject({ id: 'inst-1', status: 'paid' });
      // R61: the installment→paid and plan→completed writes must commit
      // atomically — a crash between them would strand the plan 'active'
      // forever (the installment is already paid, nothing re-triggers it).
      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
      expect(
        mockPrisma.payment_installments.count.mock.calls[0][0].where,
      ).toMatchObject({ tenant_id: tenantId, payment_plan_id: 'plan-1' });
    });

    it('leaves the plan active while installments remain open', async () => {
      mockPrisma.payment_installments.findFirst.mockResolvedValue({
        id: 'inst-1',
        amount: 500,
      });
      mockPrisma.payment_installments.update.mockResolvedValue({
        id: 'inst-1',
        amount: 500,
        due_date: new Date('2026-01-01'),
        status: 'paid',
        paid_date: new Date('2026-06-30'),
      });
      mockPrisma.payment_installments.count.mockResolvedValue(2);

      await service.markInstallmentPaid(userId, 'plan-1', 'inst-1');

      expect(mockPrisma.payment_plans.updateMany).not.toHaveBeenCalled();
    });

    it('keeps the original paid_date and repairs its completed plan when an already-paid installment is retried', async () => {
      mockPrisma.payment_installments.findFirst.mockResolvedValue({
        id: 'inst-1',
        amount: 500,
        due_date: new Date('2026-01-01'),
        status: 'paid',
        paid_date: new Date('2026-02-03'),
        payment_id: 'payment-1',
      });
      mockPrisma.payment_installments.count.mockResolvedValue(0);

      const result = await service.markInstallmentPaid(
        userId,
        'plan-1',
        'inst-1',
      );

      expect(result.paid_date).toBe('2026-02-03T00:00:00.000Z');
      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
      expect(mockPrisma.payment_installments.update).not.toHaveBeenCalled();
      expect(mockPrisma.payments.create).not.toHaveBeenCalled();
      expect(mockPrisma.invoices.updateMany).not.toHaveBeenCalled();
      expect(mockPrisma.payment_plans.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ id: 'plan-1', tenant_id: tenantId }),
          data: expect.objectContaining({ status: 'completed' }),
        }),
      );
    });

    it('does not rewrite an already-completed plan on an idempotent retry', async () => {
      mockLockAndAssertPaymentPlanRelations.mockResolvedValue({
        id: 'plan-1',
        status: 'completed',
        invoice_id: null,
        student_id: 'student-1',
        currency: 'KES',
        organization_id: null,
      });
      mockPrisma.payment_installments.findFirst.mockResolvedValue({
        id: 'inst-1',
        amount: 500,
        due_date: new Date('2026-01-01'),
        status: 'paid',
        paid_date: new Date('2026-02-03'),
        payment_id: 'payment-1',
      });
      mockPrisma.payment_installments.count.mockResolvedValue(0);

      const result = await service.markInstallmentPaid(
        userId,
        'plan-1',
        'inst-1',
      );

      expect(result.status).toBe('paid');
      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
      expect(mockPrisma.payment_plans.updateMany).not.toHaveBeenCalled();
      expect(mockPrisma.payments.create).not.toHaveBeenCalled();
      expect(mockPrisma.invoices.updateMany).not.toHaveBeenCalled();
    });

    it('rejects a plan/invoice currency mismatch before recording or crediting cash', async () => {
      mockLockAndAssertPaymentPlanRelations.mockResolvedValue({
        id: 'plan-1',
        status: 'active',
        invoice_id: 'invoice-1',
        student_id: 'student-1',
        currency: 'USD',
        organization_id: null,
      });
      mockPrisma.payment_installments.findFirst.mockResolvedValue({
        id: 'inst-1',
        amount: 500,
        due_date: new Date('2026-01-01'),
        status: 'pending',
        paid_date: null,
        payment_id: null,
      });
      mockPrisma.invoices.findFirst.mockResolvedValue({ currency: 'KES' });

      await expect(
        service.markInstallmentPaid(userId, 'plan-1', 'inst-1'),
      ).rejects.toThrow('currency does not match');
      expect(mockPrisma.payments.create).not.toHaveBeenCalled();
      expect(mockPrisma.invoices.updateMany).not.toHaveBeenCalled();
      expect(mockPrisma.payment_installments.update).not.toHaveBeenCalled();
    });

    it('writes paid_date as the tenant-local calendar day (@db.Date), not the raw UTC instant, near local midnight', async () => {
      // 2026-06-30T22:30:00Z is still 2026-06-30 in UTC but already
      // 2026-07-01 01:30 in Africa/Nairobi (UTC+3). A raw `new Date()` would
      // truncate to the UTC day (2026-06-30) — off by one for this EAT tenant.
      jest.useFakeTimers().setSystemTime(new Date('2026-06-30T22:30:00.000Z'));
      try {
        mockPrisma.payment_installments.findFirst.mockResolvedValue({
          id: 'inst-1',
          amount: 500,
        });
        mockPrisma.payment_installments.update.mockResolvedValue({
          id: 'inst-1',
          amount: 500,
          due_date: new Date('2026-01-01'),
          status: 'paid',
          paid_date: new Date('2026-07-01'),
        });
        mockPrisma.payment_installments.count.mockResolvedValue(1);

        await service.markInstallmentPaid(userId, 'plan-1', 'inst-1');

        const writtenPaidDate =
          mockPrisma.payment_installments.update.mock.calls[0][0].data
            .paid_date;
        // Tenant-local calendar day at UTC-midnight = 2026-07-01T00:00:00Z.
        expect(writtenPaidDate.toISOString()).toBe('2026-07-01T00:00:00.000Z');
      } finally {
        jest.useRealTimers();
      }
    });

    it('404s when the plan is not in the caller tenant', async () => {
      mockPrisma.payment_plans.findFirst.mockResolvedValue(null);
      mockLockAndAssertPaymentPlanRelations.mockRejectedValue(
        new NotFoundException('Payment plan plan-x not found'),
      );
      await expect(
        service.markInstallmentPaid(userId, 'plan-x', 'inst-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrisma.payment_installments.update).not.toHaveBeenCalled();
    });

    it('404s when the installment does not belong to the plan', async () => {
      mockPrisma.payment_installments.findFirst.mockResolvedValue(null);
      await expect(
        service.markInstallmentPaid(userId, 'plan-1', 'inst-x'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrisma.payment_installments.update).not.toHaveBeenCalled();
    });
  });
});
