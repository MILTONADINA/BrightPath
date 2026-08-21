import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Length, Matches } from 'class-validator';

/** Query for the most-recent currency rate on/before `date`. */
export class CurrencyRateQueryDto {
  @ApiProperty({ description: 'Base / from currency (ISO code)' })
  @IsString()
  @Length(3, 3)
  from!: string;

  @ApiProperty({ description: 'Quote / to currency (ISO code)' })
  @IsString()
  @Length(3, 3)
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
  @IsString()
  @Length(3, 3)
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
  @IsString()
  @Length(3, 3)
  from!: string;

  @ApiProperty({ description: 'Quote / to currency (ISO code)' })
  @IsString()
  @Length(3, 3)
  to!: string;

  @ApiProperty({
    description: 'Positive decimal rate, up to 6 decimal places',
    example: '153.500000',
  })
  @IsString()
  @Matches(/^\d+(\.\d{1,6})?$/, {
    message: 'rate must be a positive decimal with at most 6 decimal places',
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
