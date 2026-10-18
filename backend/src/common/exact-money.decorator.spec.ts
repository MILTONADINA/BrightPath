import { validate } from 'class-validator';
import { IsExactMoney } from './exact-money.decorator';

class ExactMoneyFixture {
  @IsExactMoney({ min: '0.01', max: '10000000' })
  amount!: unknown;
}

const errorsFor = async (amount: unknown) => {
  const fixture = new ExactMoneyFixture();
  fixture.amount = amount;
  return validate(fixture);
};

describe('IsExactMoney', () => {
  it.each(['0.01', '0.10', '9999999.99', '10000000'])(
    'accepts exact decimal string %s',
    async (amount) => expect(await errorsFor(amount)).toHaveLength(0),
  );

  it.each([0.1, '0.001', '1e3', '-1', '10000000.01', '01.00', 'NaN'])(
    'rejects inexact, malformed, or out-of-range value %p',
    async (amount) => expect(await errorsFor(amount)).not.toHaveLength(0),
  );
});
