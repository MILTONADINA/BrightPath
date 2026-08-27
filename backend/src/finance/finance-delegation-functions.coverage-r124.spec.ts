import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { FinanceSubscriptionsService } from './finance-subscriptions.service';
import { PaymentsService } from './payments.service';
import { ReconciliationEngineService } from './reconciliation-engine.service';
import {
  assertRequisitionTransition,
  findRecentDuplicateRequisition,
} from './finance-procurement.helpers';
import { PlatformInvoicesQueryDto } from './dto/platform-invoices-query.dto';
import { StudentFeePageQueryDto } from './dto/student-fee-page-query.dto';

describe('finance delegation and transform contracts (r124 coverage)', () => {
  it('keeps all subscription page delegates bound to the authenticated profile', async () => {
    const prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    const service = new FinanceSubscriptionsService(prisma as never);

    await expect(
      service.invoicePage('actor-1', { limit: 17 }),
    ).resolves.toEqual({
      data: [],
      meta: { total: 0, limit: 17, hasMore: false, nextCursor: null },
    });
    await expect(
      service.paymentPage('actor-1', { limit: 18, status: 'completed' }),
    ).resolves.toEqual({
      data: [],
      meta: { total: 0, limit: 18, hasMore: false, nextCursor: null },
    });
    await expect(service.billingSummary('actor-1')).resolves.toEqual({
      totalInvoices: 0,
      paidInvoices: 0,
      pendingInvoices: 0,
      overdueInvoices: 0,
      amountsByCurrency: [],
    });

    expect(prisma.profiles.findUnique).toHaveBeenNthCalledWith(1, {
      where: { id: 'actor-1' },
      select: { tenant_id: true },
    });
    expect(prisma.profiles.findUnique).toHaveBeenCalledTimes(3);
  });

  it('preserves organization scope through both installment delegates', async () => {
    const actorScope = {
      mode: 'restricted' as const,
      organizationIds: ['school-1'],
    };
    const installments = {
      findDetailedPlans: jest.fn().mockResolvedValue(['plan']),
      markInstallmentPaid: jest.fn().mockResolvedValue({ id: 'inst-1' }),
    };
    const service = new PaymentsService(
      {} as never,
      {} as never,
      {} as never,
      installments as never,
      {} as never,
    );

    await expect(
      service.findDetailedPaymentPlans('actor-1', actorScope),
    ).resolves.toEqual(['plan']);
    await expect(
      service.markInstallmentPaid('actor-1', 'plan-1', 'inst-1', actorScope),
    ).resolves.toEqual({ id: 'inst-1' });

    expect(installments.findDetailedPlans).toHaveBeenCalledWith(
      'actor-1',
      actorScope,
    );
    expect(installments.markInstallmentPaid).toHaveBeenCalledWith(
      'actor-1',
      'plan-1',
      'inst-1',
      actorScope,
    );
  });

  it('binds the reconciliation partial-match callback to its transaction and payment snapshot', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ payments: 1 }]),
      payments: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'payment-1',
          tenant_id: 'tenant-1',
          student_id: 'student-1',
          amount: new Prisma.Decimal('50.00'),
          currency: 'KES',
          status: 'completed',
        }),
      },
    };
    const prisma = {
      $transaction: jest.fn(async (work: (client: typeof tx) => unknown) =>
        work(tx),
      ),
    };
    const actorScope = {
      mode: 'restricted' as const,
      organizationIds: ['school-1'],
    };
    const matching = {
      findCandidateInvoicesTx: jest.fn().mockResolvedValue([
        {
          id: 'invoice-1',
          total_amount: new Prisma.Decimal('100.00'),
          amount_paid: new Prisma.Decimal('0.00'),
          currency: 'KES',
        },
      ]),
      tryMultipleInvoiceMatch: jest.fn().mockResolvedValue(null),
      applyPaymentToInvoice: jest.fn().mockResolvedValue(true),
      tryPartialMatch: jest.fn(
        async (
          _payment: unknown,
          _candidates: unknown,
          tenantId: string,
          apply: (
            paymentId: string,
            invoiceId: string,
            amount: string,
            scopedTenantId: string,
          ) => Promise<boolean>,
        ) => {
          await apply('payment-1', 'invoice-1', '50.00', tenantId);
          return {
            payment_id: 'payment-1',
            matched_invoices: ['invoice-1'],
            status: 'partial' as const,
            confidence: 85,
            notes: 'partial',
          };
        },
      ),
    };
    const service = new ReconciliationEngineService(
      prisma as never,
      matching as never,
      {} as never,
    );

    await expect(
      service.reconcilePayment('payment-1', 'tenant-1', actorScope),
    ).resolves.toMatchObject({ status: 'partial' });
    expect(matching.applyPaymentToInvoice).toHaveBeenCalledWith(
      'payment-1',
      'invoice-1',
      '50.00',
      'tenant-1',
      tx,
      { amount: new Prisma.Decimal('50.00'), currency: 'KES' },
      actorScope,
    );
  });

  it('allows a non-approval status restamp without overwriting approval data', () => {
    expect(() =>
      assertRequisitionTransition('pending', 'pending'),
    ).not.toThrow();
  });

  it('uses every effect-bearing requisition field in the duplicate window', async () => {
    const findFirst = jest.fn().mockResolvedValue({ id: 'req-1' });
    const prisma = { purchase_requisitions: { findFirst } };
    const requestedAt = Date.now();

    await expect(
      findRecentDuplicateRequisition(
        prisma as never,
        'tenant-1',
        'actor-1',
        {
          title: 'Lab supplies',
          category: 'science',
          description: 'Glassware',
          estimated_cost: '1250.00',
          priority: 'high',
        },
        'school-1',
        'KES',
      ),
    ).resolves.toEqual({ id: 'req-1' });

    const call = findFirst.mock.calls[0][0];
    expect(call.where).toMatchObject({
      tenant_id: 'tenant-1',
      requested_by: 'actor-1',
      title: 'Lab supplies',
      category: 'science',
      description: 'Glassware',
      estimated_cost: '1250.00',
      priority: 'high',
      organization_id: 'school-1',
      currency: 'KES',
      status: 'pending',
    });
    expect(call.where.created_at.gte.getTime()).toBeGreaterThanOrEqual(
      requestedAt - 45_100,
    );
    expect(call.omit).toEqual({ currency: true });
  });

  it('transforms bounded platform pagination query strings to numbers', () => {
    const dto = plainToInstance(PlatformInvoicesQueryDto, {
      page: '7',
      limit: '40',
    });

    expect(dto).toMatchObject({ page: 7, limit: 40 });
  });

  it('keeps the student fee page default and transforms an explicit limit', () => {
    expect(plainToInstance(StudentFeePageQueryDto, {}).limit).toBe(25);
    expect(plainToInstance(StudentFeePageQueryDto, { limit: '60' }).limit).toBe(
      60,
    );
  });
});
