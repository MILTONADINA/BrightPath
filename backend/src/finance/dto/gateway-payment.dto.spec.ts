import { validate } from 'class-validator';
import { CreatePendingPaymentDto } from './create-pending-payment.dto';
import {
  MobileMoneyInitiateDto,
  MpesaInitiateDto,
  StripeIntentDto,
} from './gateway-payment.dto';
import { AirtelInitiateDto } from './payments-gateway.dto';

describe('MpesaInitiateDto', () => {
  it('rejects fractional KES amounts before payment initiation', async () => {
    const dto = Object.assign(new MpesaInitiateDto(), {
      invoiceId: '11111111-1111-4111-8111-111111111111',
      phoneNumber: '254700000000',
      amount: 100.5,
    });

    const errors = await validate(dto);

    expect(errors).toEqual([expect.objectContaining({ property: 'amount' })]);
  });
});

describe('provider sub-unit DTOs', () => {
  const invoiceId = '11111111-1111-4111-8111-111111111111';

  it.each([
    [StripeIntentDto, { invoiceId, amount: '0.50' }],
    [
      MobileMoneyInitiateDto,
      { invoiceId, phone: '256700000000', amount: '0.50' },
    ],
    [
      AirtelInitiateDto,
      {
        invoiceId,
        phoneNumber: '256700000000',
        reference: 'airtel-subunit',
        amount: '0.50',
      },
    ],
    [
      CreatePendingPaymentDto,
      { invoiceId, paymentIntentId: 'intent-subunit', amount: '0.50' },
    ],
  ])('%p accepts an exact positive sub-unit amount', async (Type, input) => {
    expect(await validate(Object.assign(new Type(), input))).toEqual([]);
  });

  it.each([
    [StripeIntentDto, { invoiceId, amount: '0.001' }],
    [
      MobileMoneyInitiateDto,
      { invoiceId, phone: '256700000000', amount: '0.001' },
    ],
    [
      AirtelInitiateDto,
      {
        invoiceId,
        phoneNumber: '256700000000',
        reference: 'airtel-too-precise',
        amount: '0.001',
      },
    ],
    [
      CreatePendingPaymentDto,
      { invoiceId, paymentIntentId: 'intent-too-precise', amount: '0.001' },
    ],
  ])('%p still rejects an unrepresentable amount', async (Type, input) => {
    expect(await validate(Object.assign(new Type(), input))).toEqual([
      expect.objectContaining({ property: 'amount' }),
    ]);
  });
});
