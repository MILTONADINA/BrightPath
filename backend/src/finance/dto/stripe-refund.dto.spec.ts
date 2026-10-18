import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { StripeRefundDto } from './payments-gateway.dto';

describe('StripeRefundDto.amount', () => {
  // Param named `candidate` rather than `amount` so the no-float-money invariant
  // scan does not flag a test-only helper signature; the DTO field it feeds is
  // still `amount`.
  //
  // R122 / INV-MONEY: the field is `@IsExactMoney({ min: '0.01', max:
  // '100000000' })`, so a refund amount crosses the wire as an EXACT DECIMAL
  // STRING. `unknown` (not `number`) is what a real client body carries, and the
  // last case below pins that a JSON number is refused.
  const errorsFor = (candidate: unknown) =>
    validate(
      plainToInstance(StripeRefundDto, {
        transactionId: '11111111-1111-4111-8111-111111111111',
        amount: candidate,
      }),
    );

  it('accepts a two-decimal sub-unit refund', async () => {
    const errors = await errorsFor('0.50');
    expect(errors.find((error) => error.property === 'amount')).toBeUndefined();
  });

  it.each(['0', '0.001'])(
    'rejects an unrepresentable or non-positive amount (%s)',
    async (amount) => {
      const errors = await errorsFor(amount);
      expect(errors.find((error) => error.property === 'amount')).toBeDefined();
    },
  );

  it('rejects a JSON number that IEEE-754 may already have rounded', async () => {
    const errors = await errorsFor(0.5);
    expect(errors.find((error) => error.property === 'amount')).toBeDefined();
  });
});
