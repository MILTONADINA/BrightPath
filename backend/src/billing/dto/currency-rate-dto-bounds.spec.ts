import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  CurrencyRateQueryDto,
  LatestCurrencyRatesQueryDto,
  UpsertCurrencyRateDto,
} from './currency-rate.dto';

describe('currency-rate currency keys', () => {
  it.each([
    [CurrencyRateQueryDto, { from: ' usd ', to: ' kes ' }],
    [LatestCurrencyRatesQueryDto, { to: ' kes ' }],
    [UpsertCurrencyRateDto, { from: ' usd ', to: ' kes ', rate: '1' }],
  ])('normalizes supported keys for %p', async (Dto, input) => {
    const dto = plainToInstance(Dto, input);
    await expect(validate(dto)).resolves.toHaveLength(0);
    if ('from' in dto) expect(dto.from).toBe('USD');
    expect(dto.to).toBe('KES');
  });

  it.each([
    [CurrencyRateQueryDto, { from: 'ZZZ', to: 'KES' }],
    [LatestCurrencyRatesQueryDto, { to: 'ZZZ' }],
    [UpsertCurrencyRateDto, { from: 'USD', to: 'ZZZ', rate: '1' }],
  ])('rejects unsupported keys for %p', async (Dto, input) => {
    const dto = plainToInstance(Dto, input);
    await expect(validate(dto)).resolves.not.toHaveLength(0);
  });
});

/**
 * R120-30 — SPEC GAP candidate (proposed INV-CONTRACT-007): a DTO bound MUST
 * match the column it writes.
 *
 * `PUT /currency-rates` writes `currency_rates.rate`, which is DECIMAL(10,6)
 * (`backend/prisma/migrations/0_baseline/migration.sql` CREATE TABLE
 * "public"."currency_rates" → `"rate" DECIMAL(10,6) NOT NULL`, mirrored by
 * `model currency_rates { rate Decimal @db.Decimal(10, 6) }`; every
 * `currency_rates` statement in `backend/prisma/applied-ddl.sql` is RLS/policy
 * only, so the live column is not wider). Max value: 9999.999999.
 *
 * The validator bounded the SCALE (`\.\d{1,6}`) but left the PRECISION as an
 * unbounded `\d+`. A platform admin typing an extra digit therefore passed
 * validation, reached Postgres, raised 22003 numeric_field_overflow — which
 * prisma-error.mapper.ts has no case for, so http-exception.filter.ts fell
 * through to the generic 500 with no field named.
 *
 * Same defect shape as R71 on `library.dto.ts` (`@Max(1_000_000) // cap under
 * int4`) and R119's max_points-vs-DECIMAL(6,2) and letter_grade-vs-VarChar(5).
 */
describe('UpsertCurrencyRateDto.rate — bounded by the DECIMAL(10,6) column', () => {
  async function rateRejected(value: unknown): Promise<boolean> {
    const dto = plainToInstance(UpsertCurrencyRateDto, {
      from: 'USD',
      to: 'KES',
      rate: value,
    });
    const errors = await validate(dto);
    return errors.some((e) => e.property === 'rate');
  }

  it('REGRESSION: rejects a rate at the column ceiling (10000 overflows DECIMAL(10,6))', async () => {
    expect(await rateRejected('10000')).toBe(true);
  });

  it('REGRESSION: rejects an extra-digit typo (99999.5)', async () => {
    expect(await rateRejected('99999.5')).toBe(true);
  });

  it('REGRESSION: rejects a value whose integer part alone overflows, decimals valid', async () => {
    expect(await rateRejected('123456.123456')).toBe(true);
  });

  it('accepts the largest value the column can hold', async () => {
    expect(await rateRejected('9999.999999')).toBe(false);
  });

  it('PRESERVATION: still accepts a normal quoted rate', async () => {
    expect(await rateRejected('153.500000')).toBe(false);
  });

  it('PRESERVATION: still accepts a sub-unit rate', async () => {
    expect(await rateRejected('0.008')).toBe(false);
  });

  it('PRESERVATION: still rejects more than 6 decimal places', async () => {
    expect(await rateRejected('1.1234567')).toBe(true);
  });

  it('PRESERVATION: still rejects a non-numeric rate', async () => {
    expect(await rateRejected('abc')).toBe(true);
  });

  it('names the column bound in the message so the operator can act on it', async () => {
    const dto = plainToInstance(UpsertCurrencyRateDto, {
      from: 'USD',
      to: 'KES',
      rate: '10000',
    });
    const errors = await validate(dto);
    const message = Object.values(
      errors.find((e) => e.property === 'rate')?.constraints ?? {},
    ).join(' ');
    expect(message).toMatch(/below 10000/);
  });
});
