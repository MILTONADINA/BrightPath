import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { PaymentMethodIdParamDto } from './payment-method.dto';

describe('PaymentMethodIdParamDto', () => {
  it('passes with a valid uuid', async () => {
    const dto = plainToInstance(PaymentMethodIdParamDto, {
      id: '11111111-1111-4111-8111-111111111111',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a non-uuid id', async () => {
    const dto = plainToInstance(PaymentMethodIdParamDto, { id: 'nope' });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'id')).toBeDefined();
  });

  it('plain instantiation does not throw', () => {
    expect(() => new PaymentMethodIdParamDto()).not.toThrow();
  });
});
