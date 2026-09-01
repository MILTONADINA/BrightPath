import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { settlePaymentInstallment } from './payment-installment-settlement.helper';
import { lockAndAssertPaymentPlanRelations } from './finance-exact-payment-plan-guard.helper';

jest.mock('./finance-exact-payment-plan-guard.helper', () => ({
  lockAndAssertPaymentPlanRelations: jest.fn(),
}));
jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest.fn(),
  lockAndAssertPaymentRelations: jest.fn(),
}));

const planGuard = lockAndAssertPaymentPlanRelations as jest.Mock;

/**
 * Regression guard: payment_plans.currency is an unbounded TEXT column while
 * payments.currency is VARCHAR(3) (see prisma/schema.prisma and the 0_baseline
 * migration). Copying the plan value straight into the settlement payment made
 * an over-long code fail the INSERT with a driver-level 22001 string-data
 * right-truncation on every attempt, so the plan could never be settled again.
 */
describe('settlePaymentInstallment currency width', () => {
  const tenantId = 'tenant-1';
  const planId = 'plan-1';
  const installmentId = 'inst-1';
  const userId = 'user-1';

  let plan: {
    id: string;
    status: string;
    invoice_id: string | null;
    student_id: string;
    currency: string;
  };
  let installment: Record<string, unknown>;

  const tx = {
    $queryRaw: jest.fn(),
    payment_installments: {
      findFirst: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    payments: { create: jest.fn() },
    invoices: { findFirst: jest.fn() },
    payment_plans: { updateMany: jest.fn() },
  };

  const prisma = {
    tenants: { findUnique: jest.fn() },
    $transaction: jest.fn(),
  } as unknown as PrismaService;

  beforeEach(() => {
    jest.clearAllMocks();
    plan = {
      id: planId,
      status: 'active',
      invoice_id: null,
      student_id: 'student-1',
      currency: 'KES',
    };
    installment = {
      id: installmentId,
      amount: 500,
      due_date: new Date('2026-01-01'),
      status: 'pending',
      paid_date: null,
      payment_id: null,
    };
    (prisma.tenants.findUnique as jest.Mock).mockResolvedValue({
      timezone: 'Africa/Nairobi',
    });
    (prisma.$transaction as jest.Mock).mockImplementation((cb) => cb(tx));
    tx.$queryRaw.mockImplementation(() => Promise.resolve([plan]));
    planGuard.mockImplementation(() =>
      Promise.resolve({ ...plan, organization_id: null }),
    );
    tx.payment_installments.findFirst.mockImplementation(() =>
      Promise.resolve(installment),
    );
    tx.payment_installments.update.mockResolvedValue({
      ...installment,
      status: 'paid',
    });
    tx.payment_installments.count.mockResolvedValue(0);
    tx.payment_plans.updateMany.mockResolvedValue({ count: 1 });
    // Stand in for the VARCHAR(3) column: Postgres raises 22001 rather than
    // silently truncating, which is exactly what stranded the plan.
    tx.payments.create.mockImplementation(({ data }) => {
      if (typeof data.currency === 'string' && data.currency.length > 3) {
        return Promise.reject(
          new Error(
            'value too long for type character varying(3) (code 22001)',
          ),
        );
      }
      return Promise.resolve(data);
    });
  });

  it('rejects an over-long plan currency with a 400 instead of crashing the INSERT', async () => {
    plan.currency = 'KENYAN SHILLING';

    await expect(
      settlePaymentInstallment(prisma, tenantId, planId, installmentId, userId),
    ).rejects.toBeInstanceOf(BadRequestException);

    // Nothing may be written: a failed payment INSERT would also mean the
    // installment and plan status are left inconsistent.
    expect(tx.payments.create).not.toHaveBeenCalled();
    expect(tx.payment_installments.update).not.toHaveBeenCalled();
    expect(tx.payment_plans.updateMany).not.toHaveBeenCalled();
  });

  it('normalizes a padded, lower-case plan currency so the settlement still goes through', async () => {
    plan.currency = ' kes ';

    await settlePaymentInstallment(
      prisma,
      tenantId,
      planId,
      installmentId,
      userId,
    );

    expect(tx.payments.create).toHaveBeenCalledTimes(1);
    expect(tx.payments.create.mock.calls[0][0].data.currency).toBe('KES');
  });

  it('stamps a normal plan currency verbatim rather than substituting a default', async () => {
    plan.currency = 'NGN';

    await settlePaymentInstallment(
      prisma,
      tenantId,
      planId,
      installmentId,
      userId,
    );

    expect(tx.payments.create.mock.calls[0][0].data.currency).toBe('NGN');
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      timeout: 10_000,
    });
  });

  it('falls back to KES only when the plan carries no currency at all', async () => {
    plan.currency = '';

    await settlePaymentInstallment(
      prisma,
      tenantId,
      planId,
      installmentId,
      userId,
    );

    expect(tx.payments.create.mock.calls[0][0].data.currency).toBe('KES');
  });

  it('still completes a plan on retry of an already-settled installment with a bad currency', async () => {
    // The payment row already exists, so the currency is irrelevant here; a
    // retry must not be blocked from flipping the finished plan to completed.
    plan.currency = 'KENYAN SHILLING';
    installment = { ...installment, payment_id: 'pay-1', status: 'paid' };

    await settlePaymentInstallment(
      prisma,
      tenantId,
      planId,
      installmentId,
      userId,
    );

    expect(tx.payments.create).not.toHaveBeenCalled();
    expect(tx.payment_plans.updateMany).toHaveBeenCalledTimes(1);
  });

  it('does not turn a cancelled no-invoice plan into a completed plan', async () => {
    plan.status = 'cancelled';

    await expect(
      settlePaymentInstallment(prisma, tenantId, planId, installmentId, userId),
    ).rejects.toThrow('cannot accept installment settlements');

    expect(tx.payments.create).not.toHaveBeenCalled();
    expect(tx.payment_installments.update).not.toHaveBeenCalled();
    expect(tx.payment_plans.updateMany).not.toHaveBeenCalled();
  });
});
