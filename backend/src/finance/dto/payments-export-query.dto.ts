import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  Matches,
} from 'class-validator';
import {
  IsCanonicalCsv,
  NormalizeCanonicalCsv,
} from './canonical-csv-query.decorator';
import {
  PAYMENT_RESPONSE_METHODS,
  PAYMENT_RESPONSE_STATUSES,
} from './payment-response-vocabulary';

const CALENDAR_DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The complete export endpoint supports one documented keyset direction only.
 * It intentionally does not extend PaginationQueryDto: accepting `before`,
 * `page`, or `sort` and then ignoring them would certify a different result
 * than the caller requested.
 */
export class PaymentsExportQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }) => parseInt(String(value), 10))
  limit?: number = 25;

  @ApiPropertyOptional({
    description: 'Opaque forward cursor',
    maxLength: 2048,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  after?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  student_id?: string;

  @ApiPropertyOptional({ enum: PAYMENT_RESPONSE_STATUSES })
  @IsOptional()
  @NormalizeCanonicalCsv()
  @IsString()
  @MaxLength(200)
  @IsCanonicalCsv(PAYMENT_RESPONSE_STATUSES)
  status?: string;

  @ApiPropertyOptional({ enum: PAYMENT_RESPONSE_METHODS })
  @IsOptional()
  @NormalizeCanonicalCsv()
  @IsString()
  @MaxLength(200)
  @IsCanonicalCsv(PAYMENT_RESPONSE_METHODS)
  method?: string;

  @ApiPropertyOptional({ format: 'date', example: '2026-01-01' })
  @IsOptional()
  @Matches(CALENDAR_DAY, { message: 'start_date must be YYYY-MM-DD' })
  @IsDateString({ strict: true, strictSeparator: true })
  start_date?: string;

  @ApiPropertyOptional({ format: 'date', example: '2026-12-31' })
  @IsOptional()
  @Matches(CALENDAR_DAY, { message: 'end_date must be YYYY-MM-DD' })
  @IsDateString({ strict: true, strictSeparator: true })
  end_date?: string;
}
