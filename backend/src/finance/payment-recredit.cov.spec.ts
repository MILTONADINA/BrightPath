import { ConflictException } from '@nestjs/common';
import { lockAndAssertPaymentRelations } from './finance-exact-relation-guard.helper';
import { applyPaymentUpdate } from './payment-recredit';

jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertPaymentRelations: jest.fn().mockResolvedValue(undefined),
  lockAndAssertInvoiceRelations: jest.fn().mockResolvedValue(undefined),
}));

const TENANT = 'tenant-recredit-status';
const PAYMENT = '11111111-1111-4111-8111-111111111111';

/**
 * A transaction client scripted with one payment row. Only the members the
 * refused path reaches are supplied; Object.create(null) keeps it cast-free.
 */
function txWithPaymentStatus(status: string) {
  const payments = {
    findFirst: jest.fn().mockResolvedValue({
      amount: '100.00',
      status,
      invoice_id: null,
      student_id: 'student-1',
      metadata: {},
      currency: 'KES',
      payment_method: 'cash',
      payment_reference: null,
      payment_date: new Date('2026-01-01T00:00:00Z'),
    }),
    update: jest.fn().mockResolvedValue({ id: PAYMENT }),
  };
  return { tx: Object.assign(Object.create(null), { payments }), payments };
}

describe('applyPaymentUpdate expected status guard', () => {
  beforeEach(() => jest.clearAllMocks());

  it('refuses to rewrite a receipt whose status changed since the caller read it', async () => {
    const { tx, payments } = txWithPaymentStatus('pending');

    await expect(
      applyPaymentUpdate(tx, TENANT, PAYMENT, { amount: '50.00' }, 'completed'),
    ).rejects.toThrow(ConflictException);
    await expect(
      applyPaymentUpdate(tx, TENANT, PAYMENT, { amount: '50.00' }, 'completed'),
    ).rejects.toThrow('Receipt changed to pending while updating');
    expect(lockAndAssertPaymentRelations).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ tenantId: TENANT, paymentId: PAYMENT }),
    );
    expect(payments.update).not.toHaveBeenCalled();
  });
});
