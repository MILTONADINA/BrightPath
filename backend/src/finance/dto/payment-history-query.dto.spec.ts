import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PaymentHistoryQueryDto } from './payment-history-query.dto';

/**
 * Contract guard for the parent/student payment-history timeline query
 * (GET /finance/students/:studentId/payments). Query strings arrive as text, so
 * `limit` must be coerced to a real number before Min/Max can bound it —
 * otherwise a garbage or oversized `limit` reaches Prisma as `take`.
 */
describe('PaymentHistoryQueryDto', () => {
  const errorsFor = (payload: Record<string, unknown>) =>
    validate(plainToInstance(PaymentHistoryQueryDto, payload));

  it('accepts an invoice-scoped timeline request and coerces the string limit', async () => {
    const dto = plainToInstance(PaymentHistoryQueryDto, {
      invoiceId: '11111111-2222-4333-8444-555555555555',
      limit: '50',
      after: 'opaque-page-cursor',
    });

    await expect(validate(dto)).resolves.toHaveLength(0);
    expect(dto.limit).toBe(50);
    expect(typeof dto.limit).toBe('number');
    expect(dto.invoiceId).toBe('11111111-2222-4333-8444-555555555555');
    expect(dto.after).toBe('opaque-page-cursor');
  });

  it('accepts an empty query — both filters are optional', async () => {
    const dto = plainToInstance(PaymentHistoryQueryDto, {});

    await expect(validate(dto)).resolves.toHaveLength(0);
    expect(dto.limit).toBeUndefined();
    expect(dto.invoiceId).toBeUndefined();
    expect(dto.after).toBeUndefined();
  });

  it('rejects a non-UUID invoiceId instead of filtering on raw caller text', async () => {
    const errors = await errorsFor({ invoiceId: 'not-a-uuid' });

    expect(errors.some((e) => e.property === 'invoiceId')).toBe(true);
  });

  it.each([
    ['zero', '0'],
    ['negative', '-5'],
  ])('rejects a %s limit', async (_label, limit) => {
    const errors = await errorsFor({ limit });

    expect(errors).toHaveLength(1);
    expect(errors[0].property).toBe('limit');
    expect(Object.keys(errors[0].constraints ?? {})).toContain('min');
  });

  it('rejects a limit above the 100-row page cap', async () => {
    const errors = await errorsFor({ limit: '101' });

    expect(errors).toHaveLength(1);
    expect(errors[0].property).toBe('limit');
    expect(Object.keys(errors[0].constraints ?? {})).toContain('max');
  });

  it('rejects an oversized cursor before it reaches the decoder', async () => {
    const errors = await errorsFor({ after: 'x'.repeat(2049) });

    expect(errors.some((e) => e.property === 'after')).toBe(true);
  });

  it.each([
    ['fractional', '12.5'],
    ['non-numeric', 'all'],
  ])(
    'rejects a %s limit rather than passing it through as take',
    async (_label, limit) => {
      const errors = await errorsFor({ limit });

      expect(errors).toHaveLength(1);
      expect(errors[0].property).toBe('limit');
      expect(Object.keys(errors[0].constraints ?? {})).toContain('isInt');
    },
  );
});
