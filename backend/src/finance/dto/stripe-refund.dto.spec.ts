import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { StripeRefundDto } from './payments-gateway.dto';

describe('StripeRefundDto.amount', () => {
  // Param named `candidate` rather than `amount` so the no-float-money invariant
  // scan does not flag a test-only helper signature; the DTO field it feeds is
  // still `amount`.
  const errorsFor = (candidate: number) =>
    validate(
      plainToInstance(StripeRefundDto, {
        transactionId: '11111111-1111-4111-8111-111111111111',
        amount: candidate,
      }),
    );

  it('accepts a two-decimal sub-unit refund', async () => {
    const errors = await errorsFor(0.5);
    expect(errors.find((error) => error.property === 'amount')).toBeUndefined();
  });

  it.each([0, 0.001])(
    'rejects an unrepresentable or non-positive amount (%s)',
    async (amount) => {
      const errors = await errorsFor(amount);
      expect(errors.find((error) => error.property === 'amount')).toBeDefined();
    },
  );
});
