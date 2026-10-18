import { Prisma } from '@prisma/client';
import {
  fixedMoneyFromMinorUnits,
  minorUnitsFromMoney,
} from './exact-decimal.helper';
import {
  mintCreditNote,
  recordManualRefundOnPayment,
} from './refund-payment-state.helper';

describe('manual refund exact money', () => {
  it('round-trips minor units beyond IEEE safe-integer precision', () => {
    const source = '9007199254740993.01';

    const minorUnits = minorUnitsFromMoney(source);

    expect(minorUnits).toBe(900719925474099301n);
    expect(fixedMoneyFromMinorUnits(minorUnits!)).toBe(source);
  });

  it('combines cumulative manual and provider partials in exact minor units', async () => {
    const tx = {
      refunds: {
        aggregate: jest.fn().mockResolvedValue({
          _sum: { amount: new Prisma.Decimal('0.20') },
        }),
      },
      payments: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };

    await expect(
      recordManualRefundOnPayment(tx as never, 'tenant-1', {
        id: 'payment-1',
        amount: new Prisma.Decimal('0.30'),
        status: 'completed',
        invoice_id: null,
        payment_method: 'stripe',
        metadata: { provider: 'cash', refunded_amount: '0.10' },
      }),
    ).resolves.toEqual({
      cumulativeAmount: '0.30',
      fullyRefunded: true,
    });
    expect(tx.payments.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'refunded',
          metadata: {
            provider: 'cash',
            refunded_amount: '0.10',
            manual_refunded_amount: '0.20',
          },
        }),
      }),
    );
  });

  it('rejects a manual refund whose provider refund and active dispute already consume the headroom', async () => {
    const tx = {
      refunds: {
        aggregate: jest.fn().mockResolvedValue({
          _sum: { amount: new Prisma.Decimal('20.00') },
        }),
      },
      payments: { updateMany: jest.fn() },
    };

    await expect(
      recordManualRefundOnPayment(tx as never, 'tenant-1', {
        id: 'payment-1',
        amount: new Prisma.Decimal('100.00'),
        status: 'completed',
        invoice_id: null,
        payment_method: 'stripe',
        metadata: {
          refunded_amount: '50.00',
          stripe_disputed_amount: '40.00',
        },
      }),
    ).rejects.toThrow(
      'Processed refund total is inconsistent with the captured payment amount',
    );
    expect(tx.payments.updateMany).not.toHaveBeenCalled();
  });

  it('writes credit-note Decimal columns as the unchanged fixed-2 value', async () => {
    const tx = {
      credit_notes: { create: jest.fn().mockResolvedValue({ id: 'note-1' }) },
    };

    await mintCreditNote(
      tx as never,
      'tenant-1',
      {
        id: 'refund-1',
        student_id: 'student-1',
        refund_method: 'credit_note',
        currency: 'KES',
        reason: 'retain as credit',
      },
      new Prisma.Decimal('99999999.99'),
      'user-1',
    );

    expect(tx.credit_notes.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        amount: '99999999.99',
        remaining_balance: '99999999.99',
      }),
    });
  });
});
