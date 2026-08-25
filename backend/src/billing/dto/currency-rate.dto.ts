import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches } from 'class-validator';
import { IsCanonicalCurrencyCode } from '../../common/canonical-currency.decorator';

/** Query for the most-recent currency rate on/before `date`. */
export class CurrencyRateQueryDto {
  @ApiProperty({ description: 'Base / from currency (ISO code)' })
  @IsCanonicalCurrencyCode()
  from!: string;

  @ApiProperty({ description: 'Quote / to currency (ISO code)' })
  @IsCanonicalCurrencyCode()
  to!: string;

  @ApiPropertyOptional({ description: 'YYYY-MM-DD effective date upper bound' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be YYYY-MM-DD' })
  date?: string;
}

/** Query for the latest stored rate of every currency INTO one quote currency. */
export class LatestCurrencyRatesQueryDto {
  @ApiProperty({ description: 'Quote / to currency (ISO code)' })
  @IsCanonicalCurrencyCode()
  to!: string;

  @ApiPropertyOptional({ description: 'YYYY-MM-DD effective date upper bound' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be YYYY-MM-DD' })
  date?: string;
}

/**
 * Upsert one platform FX rate.
 *
 * `rate` is a STRING: `currency_rates.rate` is `Decimal(10,6)`, and routing an
 * operator-entered rate through a JS float before it reaches the column is how
 * a 6-dp reference rate silently loses its last digits.
 */
export class UpsertCurrencyRateDto {
  @ApiProperty({ description: 'Base / from currency (ISO code)' })
  @IsCanonicalCurrencyCode()
  from!: string;

  @ApiProperty({ description: 'Quote / to currency (ISO code)' })
  @IsCanonicalCurrencyCode()
  to!: string;

  @ApiProperty({
    description:
      'Positive decimal rate below 10000, up to 6 decimal places ' +
      '(currency_rates.rate is DECIMAL(10,6))',
    example: '153.500000',
  })
  @IsString()
  // R120-30: the integer part used to be an unbounded `\d+`, so the validator
  // bounded the SCALE of the column but not its PRECISION. `currency_rates.rate`
  // is DECIMAL(10,6) (baseline DDL + schema.prisma, no post-baseline widening in
  // applied-ddl.sql), i.e. max 9999.999999. A larger value passed validation,
  // reached Postgres, raised 22003 numeric_field_overflow — which
  // prisma-error.mapper.ts has no case for, so http-exception.filter.ts took the
  // generic branch and the platform admin got a 500 instead of a 400 naming the
  // field. Same shape the library DTO already caps with `@Max(1_000_000)`.
  // A pair that genuinely needs >= 10000 needs a widening migration on the
  // column, not a relaxed validator.
  @Matches(/^\d{1,4}(\.\d{1,6})?$/, {
    message:
      'rate must be a positive decimal below 10000 with at most 6 decimal places',
  })
  rate!: string;

  @ApiPropertyOptional({
    description: 'YYYY-MM-DD the rate takes effect (defaults to today)',
  })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be YYYY-MM-DD' })
  effective_date?: string;
}
