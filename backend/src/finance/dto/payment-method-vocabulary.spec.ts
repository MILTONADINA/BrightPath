import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreatePaymentDto } from './create-payment.dto';
import { PAYMENT_RESPONSE_METHODS } from './payment-response-vocabulary';
import { UpdatePaymentDto } from './update-payment.dto';

const create = (payment_method: string) =>
  plainToInstance(CreatePaymentDto, {
    receipt_number: 'RCP-1',
    student_id: '11111111-1111-4111-8111-111111111111',
    amount: '10.00',
    payment_method,
    payment_date: '2026-08-25',
  });

describe('canonical payment-method vocabulary', () => {
  it.each(['cash', 'mobile_money', 'mtn_mobile_money', 'stripe'])(
    'accepts the production writer value %s',
    async (method) => {
      expect(await validate(create(method))).toEqual([]);
      expect(
        await validate(
          plainToInstance(UpdatePaymentDto, { payment_method: method }),
        ),
      ).toEqual([]);
      expect(PAYMENT_RESPONSE_METHODS).toContain(method);
    },
  );

  it('rejects an arbitrary method on both create and correction writes', async () => {
    await expect(validate(create('barter'))).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ property: 'payment_method' }),
      ]),
    );
    await expect(
      validate(plainToInstance(UpdatePaymentDto, { payment_method: 'barter' })),
    ).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ property: 'payment_method' }),
      ]),
    );
  });
});
