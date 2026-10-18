import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import {
  assertPaymentPlanScheduleIntegrity,
  type PaymentPlanScheduleIntegrityInput,
} from './payment-plan-schedule-integrity.helper';

const paymentId = '55555555-5555-4555-8555-555555555555';

function validPlan(): PaymentPlanScheduleIntegrityInput {
  return {
    id: '22222222-2222-4222-8222-222222222222',
    tenant_id: '11111111-1111-4111-8111-111111111111',
    student_id: '33333333-3333-4333-8333-333333333333',
    invoice_id: '44444444-4444-4444-8444-444444444444',
    total_amount: new Prisma.Decimal('100.00'),
    currency: 'KES',
    installments_count: 1,
    frequency: 'monthly',
    status: 'active',
    payment_installments: [
      {
        id: '66666666-6666-4666-8666-666666666666',
        tenant_id: '11111111-1111-4111-8111-111111111111',
        payment_plan_id: '22222222-2222-4222-8222-222222222222',
        installment_number: 1,
        due_date: new Date('2026-08-01T00:00:00.000Z'),
        amount: new Prisma.Decimal('100.00'),
        paid_amount: new Prisma.Decimal('100.00'),
        status: 'paid',
        paid_date: new Date('2026-08-02T00:00:00.000Z'),
        payment_id: paymentId,
        payments: {
          id: paymentId,
          tenant_id: '11111111-1111-4111-8111-111111111111',
          student_id: '33333333-3333-4333-8333-333333333333',
          invoice_id: '44444444-4444-4444-8444-444444444444',
          amount: new Prisma.Decimal('100.00'),
          status: 'completed',
          currency: 'KES',
          deleted_at: null,
        },
      },
    ],
  };
}

describe('payment-plan schedule constituent integrity', () => {
  it('accepts a paid installment only with the exact linked completed payment', () => {
    expect(() => assertPaymentPlanScheduleIntegrity(validPlan())).not.toThrow();
  });

  it.each([
    [
      'paid amount drift',
      (plan: PaymentPlanScheduleIntegrityInput) => {
        plan.payment_installments[0].paid_amount = '99.00';
      },
    ],
    [
      'missing payment link',
      (plan: PaymentPlanScheduleIntegrityInput) => {
        plan.payment_installments[0].payment_id = null;
        plan.payment_installments[0].payments = null;
      },
    ],
    [
      'provider row is not completed',
      (plan: PaymentPlanScheduleIntegrityInput) => {
        plan.payment_installments[0].payments!.status = 'failed';
      },
    ],
  ])('rejects %s', (_label, mutate) => {
    const plan = validPlan();
    mutate(plan);
    expect(() => assertPaymentPlanScheduleIntegrity(plan)).toThrow(
      DomainException,
    );
  });

  it('requires an unpaid installment to have zero money and no linked payment', () => {
    const plan = validPlan();
    const installment = plan.payment_installments[0];
    installment.status = 'pending';
    installment.paid_date = null;
    installment.paid_amount = '1.00';
    installment.payment_id = null;
    installment.payments = null;
    expect(() => assertPaymentPlanScheduleIntegrity(plan)).toThrow(
      DomainException,
    );
  });
});
