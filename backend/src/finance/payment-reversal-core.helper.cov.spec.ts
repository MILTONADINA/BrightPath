import { BadRequestException, ConflictException } from '@nestjs/common';
import { planManualReversal } from './payment-reversal-core.helper';

const payment = {
  payment_method: 'cash',
  status: 'completed',
  invoice_id: 'inv',
  amount: '10.00',
  currency: 'KES',
};

describe('manual reversal plan guards', () => {
  it('refuses a payment that is not completed', () => {
    expect(() => planManualReversal({ ...payment, status: 'pending' })).toThrow(
      ConflictException,
    );
  });

  it('refuses a completed payment with no invoice', () => {
    expect(() =>
      planManualReversal({ ...payment, invoice_id: null as never }),
    ).toThrow(ConflictException);
  });

  it('refuses a non-positive amount', () => {
    expect(() => planManualReversal({ ...payment, amount: '0' })).toThrow(
      BadRequestException,
    );
  });
});
