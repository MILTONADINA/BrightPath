import { Prisma } from '@prisma/client';
import { findPaymentPlanSummaries } from './payment-plan-summary.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';

function validPlan() {
  return {
    id: '22222222-2222-4222-8222-222222222222',
    tenant_id: TENANT,
    student_id: '33333333-3333-4333-8333-333333333333',
    invoice_id: null,
    total_amount: new Prisma.Decimal('100.00'),
    currency: 'KES',
    installments_count: 1,
    frequency: 'monthly',
    status: 'active',
    created_at: new Date('2026-01-01T00:00:00.000Z'),
    invoices: null,
    payment_installments: [
      {
        id: '44444444-4444-4444-8444-444444444444',
        tenant_id: TENANT,
        payment_plan_id: '22222222-2222-4222-8222-222222222222',
        installment_number: 1,
        due_date: new Date('2026-02-01T00:00:00.000Z'),
        amount: new Prisma.Decimal('100.00'),
        status: 'pending',
        paid_date: null,
      },
    ],
  };
}

function prismaFor(plan: ReturnType<typeof validPlan>) {
  const tx = {
    payment_plans: { findMany: jest.fn().mockResolvedValue([plan]) },
    $queryRaw: jest
      .fn()
      .mockResolvedValue([
        { poisoned_invoice_relation: false, poisoned_schedule: false },
      ]),
    $executeRaw: jest.fn().mockResolvedValue(0),
  };
  return {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
    },
    $executeRaw: tx.$executeRaw,
    $transaction: jest.fn((run: (client: typeof tx) => unknown) => run(tx)),
    tx,
  } as any;
}

describe('payment-plan summary response contract', () => {
  it('publishes a positive, complete schedule as exact strings', async () => {
    const result = await findPaymentPlanSummaries(
      prismaFor(validPlan()),
      'user-1',
    );

    expect(result).toEqual([
      expect.objectContaining({
        total_amount: '100.00',
        installments: 1,
        payment_schedule: [
          expect.objectContaining({ amount: '100.00', installment_number: 1 }),
        ],
      }),
    ]);
  });

  it('keeps poison proof and reconciliation on the requested student cohort', async () => {
    const plan = validPlan();
    const prisma = prismaFor(plan);

    await findPaymentPlanSummaries(prisma, 'user-1', plan.student_id);

    const preflight = prisma.tx.$queryRaw.mock.calls[0][0];
    expect(preflight.strings.join(' ')).toContain('p.student_id =');
    expect(preflight.values).toContain(plan.student_id);
    const repair = prisma.tx.$executeRaw.mock.calls[0][0];
    expect(repair.strings.join(' ')).toContain('p.student_id =');
    expect(repair.values).toContain(plan.student_id);
  });

  it.each([
    [
      'zero installments',
      (plan: ReturnType<typeof validPlan>) => {
        plan.installments_count = 0;
        plan.payment_installments = [];
        plan.total_amount = new Prisma.Decimal(0);
      },
    ],
    [
      'more than 60 installments',
      (plan: ReturnType<typeof validPlan>) => {
        plan.installments_count = 61;
        plan.total_amount = new Prisma.Decimal('61.00');
        plan.payment_installments = Array.from({ length: 61 }, (_, index) => ({
          ...plan.payment_installments[0],
          id: `installment-${index + 1}`,
          installment_number: index + 1,
          amount: new Prisma.Decimal('1.00'),
        }));
      },
    ],
    [
      'a non-positive installment',
      (plan: ReturnType<typeof validPlan>) => {
        plan.payment_installments[0].amount = new Prisma.Decimal('-1.00');
        plan.total_amount = new Prisma.Decimal('-1.00');
      },
    ],
  ])('fails closed on %s', async (_label, poison) => {
    const plan = validPlan();
    poison(plan);

    await expect(
      findPaymentPlanSummaries(prismaFor(plan), 'user-1'),
    ).rejects.toThrow('schedule or vocabulary is inconsistent');
  });

  it.each(['missing plan relation', 'cross-tenant plan relation'])(
    'fails before reconciliation/materialization for a %s',
    async () => {
      const prisma = prismaFor(validPlan());
      prisma.tx.$queryRaw.mockResolvedValueOnce([
        { poisoned_invoice_relation: true, poisoned_schedule: false },
      ]);

      await expect(findPaymentPlanSummaries(prisma, 'user-1')).rejects.toThrow(
        'Payment invoice relation ownership could not be established',
      );
      expect(prisma.tx.$executeRaw).not.toHaveBeenCalled();
      expect(prisma.tx.payment_plans.findMany).not.toHaveBeenCalled();
    },
  );

  it('rejects a completed plan while any live installment remains unpaid', async () => {
    const plan = validPlan();
    plan.status = 'completed';

    await expect(
      findPaymentPlanSummaries(prismaFor(plan), 'user-1'),
    ).rejects.toThrow('schedule or vocabulary is inconsistent');
  });

  it.each(['active', 'cancelled'])(
    'preserves a valid partial schedule on a %s plan',
    async (status) => {
      const plan = validPlan();
      plan.status = status;

      await expect(
        findPaymentPlanSummaries(prismaFor(plan), 'user-1'),
      ).resolves.toEqual([expect.objectContaining({ status })]);
    },
  );
});
