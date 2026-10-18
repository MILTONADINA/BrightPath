import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreatePaymentEventDto } from './bank-transfer.dto';

/**
 * Regression guard: CreatePaymentEventDto.amount is persisted as
 * payment_events.amount Decimal(15,2) by billing-bank-transfers.service.ts.
 * It shipped with only @Min(0) and no @Max, so an oversized value (e.g. 1e14)
 * passed validation then overflowed the column → unhandled 500 instead of a
 * clean 400. amount must now be bounded by MONEY_MAX (10,000,000, 2 dp),
 * mirroring the sibling finance money DTOs.
 *
 * The bound is expressed with @IsExactMoney, so the transport value is an exact
 * decimal STRING: a JSON number would already have been through IEEE-754 by the
 * time any validator ran, so it is refused outright rather than range-checked.
 */
describe('CreatePaymentEventDto.amount money bounds', () => {
  async function amountErrors(value: unknown) {
    const dto = plainToInstance(CreatePaymentEventDto, {
      payment_type: 'subscription',
      payment_method: 'bank_transfer',
      amount: value,
      currency: 'KES',
      status: 'completed',
    });
    const errors = await validate(dto);
    return errors.some((e) => e.property === 'amount');
  }

  it('rejects a negative amount', async () => {
    expect(await amountErrors('-1')).toBe(true);
  });

  it('rejects an amount above the 10M cap (would overflow Decimal(15,2))', async () => {
    expect(await amountErrors('100000000000000')).toBe(true);
  });

  it('rejects an amount just over the cap', async () => {
    expect(await amountErrors('10000001')).toBe(true);
  });

  it('rejects 3-decimal-place precision', async () => {
    expect(await amountErrors('100.123')).toBe(true);
  });

  it('rejects a JSON number — money crosses the wire as a decimal string', async () => {
    expect(await amountErrors(15000.5)).toBe(true);
    expect(await amountErrors(10_000_000)).toBe(true);
  });

  it('accepts a normal 2dp amount', async () => {
    expect(await amountErrors('15000.50')).toBe(false);
  });

  it('accepts the cap exactly', async () => {
    expect(await amountErrors('10000000')).toBe(false);
  });
});
