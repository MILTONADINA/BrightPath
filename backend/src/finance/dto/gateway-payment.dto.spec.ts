import { validate } from 'class-validator';
import { MpesaInitiateDto } from './gateway-payment.dto';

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
