import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PaymentAnalyticsQueryDto } from './payment-analytics-query.dto';

describe('PaymentAnalyticsQueryDto calendar range (INV-TIME-005)', () => {
  async function errors(input: Record<string, unknown>) {
    return validate(plainToInstance(PaymentAnalyticsQueryDto, input));
  }

  it('accepts an ordered pair of real calendar days', async () => {
    await expect(
      errors({ from: '2026-02-01', to: '2026-02-28' }),
    ).resolves.toHaveLength(0);
  });

  it.each(['2026-02-30', '2025-02-29', '2026-13-01'])(
    'rejects impossible calendar day %s',
    async (day) => {
      expect(await errors({ from: day })).not.toHaveLength(0);
    },
  );

  it('rejects a reversed range before it reaches Prisma', async () => {
    const result = await errors({ from: '2026-03-31', to: '2026-03-01' });
    expect(result).toHaveLength(1);
    expect(result[0].constraints).toHaveProperty('isDateOnOrAfter');
  });
});
