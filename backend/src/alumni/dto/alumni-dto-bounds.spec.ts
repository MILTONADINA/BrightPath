import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  ConvertToAlumniDto,
  CreateAlumniDto,
  CreateContributionDto,
  CreateEmploymentDto,
  CreateEventDto,
  UpdateAlumniDto,
} from './alumni.dto';

/**
 * Regression guard for the "Unbounded alumni-contribution DTO" audit finding
 * (LOW): CreateContributionDto previously declared `@IsOptional() @IsNumber()
 * amount?: number`; // justified: INV-MONEY-002 — quoted removed code, not an executable money field.
 * It had no @Min/@Max, and used bare @IsString() (no @MaxLength) on the
 * free-text fields. The whole DTO is spread raw into
 * prisma.alumni_contributions.create, so a caller could submit a negative /
 * absurd amount or oversized strings. Bounds now match the underlying columns:
 *   - amount            -> Decimal(12,2), carried as an exact decimal STRING
 *                          (@IsExactMoney): 0 .. 1_000_000_000, max 2 decimals
 *   - contribution_type -> VarChar(50)
 *   - currency          -> canonical supported ISO 4217 code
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

  // `amount` is `@IsExactMoney({ min: '0', max: '1000000000' })` over a
  // `Decimal(12,2)` column: the transport value is an exact decimal STRING, so
  // JSON.parse never rounds it through IEEE-754 first. The bounds below are
  // therefore expressed as strings; a JSON number is rejected outright (see
  // the float case), which is the point of the contract.
  describe('amount', () => {
    it('rejects a negative value', async () => {
      expect(await errorsFor('amount', '-1')).not.toHaveLength(0);
    });

    it('rejects a value over the 1B cap', async () => {
      expect(await errorsFor('amount', '1000000001')).not.toHaveLength(0);
    });

    it('rejects a value with more than 2 decimal places', async () => {
      expect(await errorsFor('amount', '100.123')).not.toHaveLength(0);
    });

    it('rejects a JSON number — money must not ride in as a float', async () => {
      expect(await errorsFor('amount', 50000.5)).not.toHaveLength(0);
      expect(await errorsFor('amount', 0)).not.toHaveLength(0);
    });

    it('accepts a normal in-bounds value', async () => {
      expect(await errorsFor('amount', '50000.50')).toHaveLength(0);
    });

    it('accepts zero', async () => {
      expect(await errorsFor('amount', '0')).toHaveLength(0);
    });

    it('accepts an omitted (optional) value', async () => {
      const dto = plainToInstance(CreateContributionDto, { ...base });
      const errors = await validate(dto);
      expect(errors.filter((e) => e.property === 'amount')).toHaveLength(0);
    });
  });

  describe.each<[string, number]>([
    ['contribution_type', 50],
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

  describe('currency', () => {
    it('rejects an unsupported three-letter code', async () => {
      expect(await errorsFor('currency', 'ZZZ')).not.toHaveLength(0);
    });

    it('normalizes a supported code to canonical uppercase', async () => {
      const dto = plainToInstance(CreateContributionDto, {
        ...base,
        currency: ' kes ',
      });
      expect(await validate(dto)).toHaveLength(0);
      expect(dto.currency).toBe('KES');
    });

    it('preserves an omitted optional currency', async () => {
      expect(await errorsFor('currency', undefined)).toHaveLength(0);
    });
  });
});

/**
 * Regression guard for the R74 input-validation finding: `graduation_year`
 * (and the ConvertToAlumniDto `graduationYear` alias) maps to an INTEGER column
 * and was declared with a bare @IsInt — an int4-overflow / corrupt-grouping
 * value rode straight through to Prisma (500). Bounds now mirror a sane
 * graduation window: 1950 .. 2100.
 */
describe('Alumni graduation-year bounds', () => {
  async function yearErrors(
    cls: new () => object,
    field: string,
    base: Record<string, unknown>,
    value: unknown,
  ) {
    const dto = plainToInstance(cls, { ...base, [field]: value });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === field);
  }

  describe('CreateAlumniDto.graduation_year', () => {
    const base = { student_id: '00000000-0000-0000-0000-000000000000' };

    it('rejects a year below 1950', async () => {
      expect(
        await yearErrors(CreateAlumniDto, 'graduation_year', base, 1949),
      ).not.toHaveLength(0);
    });

    it('rejects a year above 2100', async () => {
      expect(
        await yearErrors(CreateAlumniDto, 'graduation_year', base, 2101),
      ).not.toHaveLength(0);
    });

    it('accepts an in-window year', async () => {
      expect(
        await yearErrors(CreateAlumniDto, 'graduation_year', base, 2024),
      ).toHaveLength(0);
    });
  });

  describe('UpdateAlumniDto.graduation_year (optional)', () => {
    it('rejects a year below 1950', async () => {
      expect(
        await yearErrors(UpdateAlumniDto, 'graduation_year', {}, 1949),
      ).not.toHaveLength(0);
    });

    it('rejects a year above 2100', async () => {
      expect(
        await yearErrors(UpdateAlumniDto, 'graduation_year', {}, 2101),
      ).not.toHaveLength(0);
    });

    it('accepts an omitted (optional) value', async () => {
      const dto = plainToInstance(UpdateAlumniDto, {});
      const errors = await validate(dto);
      expect(
        errors.filter((e) => e.property === 'graduation_year'),
      ).toHaveLength(0);
    });
  });

  describe('ConvertToAlumniDto.graduationYear', () => {
    it('rejects a year below 1950', async () => {
      expect(
        await yearErrors(ConvertToAlumniDto, 'graduationYear', {}, 1949),
      ).not.toHaveLength(0);
    });

    it('rejects a year above 2100', async () => {
      expect(
        await yearErrors(ConvertToAlumniDto, 'graduationYear', {}, 2101),
      ).not.toHaveLength(0);
    });

    it('accepts an in-window year', async () => {
      expect(
        await yearErrors(ConvertToAlumniDto, 'graduationYear', {}, 2024),
      ).toHaveLength(0);
    });
  });
});

/**
 * Regression guard for the R-input-validation finding: `current_email` was a
 * bare @IsString (malformed addresses persisted to a VarChar(255) column) and
 * `current_phone` was unbounded (VarChar(20)). Both fields are now validated on
 * CreateAlumniDto and UpdateAlumniDto:
 *   - current_email -> @IsEmail + @MaxLength(255)
 *   - current_phone -> @IsString + @MaxLength(20)
 * Both remain @IsOptional.
 */
describe('Alumni contact-field bounds', () => {
  async function fieldErrors(
    cls: new () => object,
    field: string,
    base: Record<string, unknown>,
    value: unknown,
  ) {
    const dto = plainToInstance(cls, { ...base, [field]: value });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === field);
  }

  describe.each<[string, new () => object, Record<string, unknown>]>([
    [
      'CreateAlumniDto',
      CreateAlumniDto,
      {
        student_id: '00000000-0000-0000-0000-000000000000',
        graduation_year: 2024,
      },
    ],
    ['UpdateAlumniDto', UpdateAlumniDto, {}],
  ])('%s', (_name, cls, base) => {
    describe('current_email', () => {
      it('rejects a malformed email', async () => {
        expect(
          await fieldErrors(cls, 'current_email', base, 'not-an-email'),
        ).not.toHaveLength(0);
      });

      it('rejects an over-long email (>255 chars)', async () => {
        const local = 'x'.repeat(250);
        expect(
          await fieldErrors(cls, 'current_email', base, `${local}@a.io`),
        ).not.toHaveLength(0);
      });

      it('accepts a well-formed email', async () => {
        expect(
          await fieldErrors(cls, 'current_email', base, 'grad@example.com'),
        ).toHaveLength(0);
      });

      it('accepts an omitted (optional) value', async () => {
        const dto = plainToInstance(cls, { ...base });
        const errors = await validate(dto);
        expect(
          errors.filter((e) => e.property === 'current_email'),
        ).toHaveLength(0);
      });
    });

    describe('current_phone', () => {
      it('rejects an over-long phone (>20 chars)', async () => {
        expect(
          await fieldErrors(cls, 'current_phone', base, 'x'.repeat(21)),
        ).not.toHaveLength(0);
      });

      it('accepts an in-bounds international phone', async () => {
        expect(
          await fieldErrors(cls, 'current_phone', base, '+254712345678'),
        ).toHaveLength(0);
      });

      it('accepts an omitted (optional) value', async () => {
        const dto = plainToInstance(cls, { ...base });
        const errors = await validate(dto);
        expect(
          errors.filter((e) => e.property === 'current_phone'),
        ).toHaveLength(0);
      });
    });
  });
});

/**
 * Regression guard for the LOW input-validation finding: the persisted free-text
 * fields on CreateEmploymentDto (job_title, industry) and CreateEventDto
 * (description, location) were bare @IsString with no @MaxLength. Each maps to a
 * VarChar(255) column, so an oversized value would overflow at the DB layer
 * (Postgres 22001 / 500) instead of failing validation. Bounds now match the
 * columns: @MaxLength(255).
 */
describe('Alumni employment/event @MaxLength(255) bounds', () => {
  async function errorsFor(
    cls: new () => object,
    base: Record<string, unknown>,
    field: string,
    value: unknown,
  ) {
    const dto = plainToInstance(cls, { ...base, [field]: value });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === field);
  }

  describe.each<[string, new () => object, Record<string, unknown>, string]>([
    [
      'CreateEmploymentDto',
      CreateEmploymentDto,
      { company_name: 'Safaricom PLC' },
      'job_title',
    ],
    [
      'CreateEmploymentDto',
      CreateEmploymentDto,
      { company_name: 'Safaricom PLC' },
      'industry',
    ],
    [
      'CreateEventDto',
      CreateEventDto,
      { event_name: 'Reunion', event_date: '2026-01-01' },
      'description',
    ],
    [
      'CreateEventDto',
      CreateEventDto,
      { event_name: 'Reunion', event_date: '2026-01-01' },
      'location',
    ],
  ])('%s.%s', (_name, cls, base, field) => {
    it('rejects an over-long string (>255 chars)', async () => {
      expect(
        await errorsFor(cls, base, field, 'x'.repeat(256)),
      ).not.toHaveLength(0);
    });

    it('accepts a string at the 255 limit', async () => {
      expect(await errorsFor(cls, base, field, 'x'.repeat(255))).toHaveLength(
        0,
      );
    });

    it('accepts an omitted (optional) value', async () => {
      const dto = plainToInstance(cls, { ...base });
      const errors = await validate(dto);
      expect(errors.filter((e) => e.property === field)).toHaveLength(0);
    });
  });
});
