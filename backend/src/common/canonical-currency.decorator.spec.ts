import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { IsCanonicalCurrencyCode } from './canonical-currency.decorator';

class CurrencyInput {
  @IsCanonicalCurrencyCode()
  currency!: string;
}

describe('IsCanonicalCurrencyCode', () => {
  it('trims and uppercases a supported currency before validation', async () => {
    const dto = plainToInstance(CurrencyInput, { currency: ' kes ' });
    expect(dto.currency).toBe('KES');
    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it.each(['ZZZ', 'US', '', 123, null])(
    'rejects unsupported input %p',
    async (currency) => {
      const dto = plainToInstance(CurrencyInput, { currency });
      await expect(validate(dto)).resolves.not.toHaveLength(0);
    },
  );
});
