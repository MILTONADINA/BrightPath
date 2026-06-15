import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateContributionDto } from './alumni.dto';

/**
 * Regression guard for the "Unbounded alumni-contribution DTO" audit finding
 * (LOW): CreateContributionDto previously declared `@IsOptional() @IsNumber()
 * amount?: number` with no @Min/@Max, and bare @IsString() (no @MaxLength) on
 * the free-text fields. The whole DTO is spread raw into
 * prisma.alumni_contributions.create, so a caller could submit a negative /
 * absurd amount or oversized strings. Bounds now match the underlying columns:
 *   - amount            -> Decimal(12,2): 0 .. 1_000_000_000, max 2 decimals
 *   - contribution_type -> VarChar(50)
 *   - currency          -> VarChar(3)
 *   - purpose           -> VarChar(255)
 *   - payment_method    -> VarChar(50)
 *   - description        -> text (capped at 2000 chars for sanity)
 */
describe('CreateContributionDto bounds', () => {
  const base = {
    contribution_type: 'financial',
    description: 'Annual giving',
  };

  async function errorsFor(field: string, value: unknown) {
    const dto = plainToInstance(CreateContributionDto, {
      ...base,
      [field]: value,
    });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === field);
  }

  describe('amount', () => {
    it('rejects a negative value', async () => {
      expect(await errorsFor('amount', -1)).not.toHaveLength(0);
    });

    it('rejects a value over the 1B cap', async () => {
      expect(await errorsFor('amount', 1_000_000_001)).not.toHaveLength(0);
    });

    it('rejects a value with more than 2 decimal places', async () => {
      expect(await errorsFor('amount', 100.123)).not.toHaveLength(0);
    });

    it('accepts a normal in-bounds value', async () => {
      expect(await errorsFor('amount', 50000.5)).toHaveLength(0);
    });

    it('accepts zero', async () => {
      expect(await errorsFor('amount', 0)).toHaveLength(0);
    });

    it('accepts an omitted (optional) value', async () => {
      const dto = plainToInstance(CreateContributionDto, { ...base });
      const errors = await validate(dto);
      expect(errors.filter((e) => e.property === 'amount')).toHaveLength(0);
    });
  });

  describe.each<[string, number]>([
    ['contribution_type', 50],
    ['currency', 3],
    ['purpose', 255],
    ['payment_method', 50],
    ['description', 2000],
  ])('%s @MaxLength(%i)', (field, max) => {
    it('rejects an over-long string', async () => {
      expect(await errorsFor(field, 'x'.repeat(max + 1))).not.toHaveLength(0);
    });

    it('accepts a string at the limit', async () => {
      expect(await errorsFor(field, 'x'.repeat(max))).toHaveLength(0);
    });
  });
});
