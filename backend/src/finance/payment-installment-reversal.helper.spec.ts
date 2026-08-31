import { Prisma } from '@prisma/client';
import {
  addInstallmentReversalMarker,
  hasInstallmentReversalMarker,
  readInstallmentReversalMarker,
  removeInstallmentReversalMarker,
  type LockedLinkedInstallment,
} from './payment-installment-reversal.helper';

const linked = {
  installment: {
    id: 'installment-1',
    payment_plan_id: 'plan-1',
    amount: new Prisma.Decimal('25.00'),
    paid_amount: new Prisma.Decimal('25.00'),
    status: 'paid',
    paid_date: new Date('2026-08-31'),
    payment_id: 'payment-1',
  },
  plan: {
    id: 'plan-1',
    status: 'active',
    invoice_id: 'invoice-1',
    student_id: 'student-1',
    currency: 'KES',
    organization_id: null,
  },
} satisfies LockedLinkedInstallment;

describe('payment-installment reversal identity', () => {
  it('stores an exact server-owned restore marker without discarding metadata', () => {
    const metadata = addInstallmentReversalMarker(
      { source: 'correction' },
      linked,
    );
    expect(hasInstallmentReversalMarker(metadata)).toBe(true);
    expect(readInstallmentReversalMarker(metadata)).toEqual({
      installment_id: 'installment-1',
      plan_id: 'plan-1',
      amount: '25.00',
      currency: 'KES',
    });
    expect(metadata.source).toBe('correction');
  });

  it('removes only the restore marker on re-credit', () => {
    const cleared = removeInstallmentReversalMarker(
      addInstallmentReversalMarker({ source: 'correction' }, linked),
    );
    expect(cleared).toEqual({ source: 'correction' });
    expect(hasInstallmentReversalMarker(cleared)).toBe(false);
  });

  it('treats malformed markers as present but unreadable', () => {
    const metadata = {
      payment_installment_reversal: { installment_id: 'only-id' },
    };
    expect(hasInstallmentReversalMarker(metadata)).toBe(true);
    expect(readInstallmentReversalMarker(metadata)).toBeNull();
  });
});
