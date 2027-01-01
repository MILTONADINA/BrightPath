import { ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import {
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import {
  IsCanonicalCsv,
  NormalizeCanonicalCsv,
} from './canonical-csv-query.decorator';
import {
  PAYMENT_RESPONSE_METHODS,
  PAYMENT_RESPONSE_STATUSES,
} from './payment-response-vocabulary';

/**
 * Payments list query. Extends pagination with the payment-specific filters so
 * a call like `?status=pending&method=mpesa` validates cleanly — binding the
 * whole query to PaginationQueryDto alone rejects these as non-whitelisted
 * (400) under the global forbidNonWhitelisted ValidationPipe.
 * The list pages forward by cursor only, so `page`, `before` and `sort` are
 * refused (400) rather than accepted and ignored.
 */
export class PaymentsQueryDto extends OmitType(PaginationQueryDto, [
  'page',
  'before',
  'sort',
] as const) {
  @ApiPropertyOptional({ description: 'Filter by student id', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  student_id?: string;

  @ApiPropertyOptional({
    description: 'Filter by status (comma-separated, e.g. pending,completed)',
  })
  @IsOptional()
  @NormalizeCanonicalCsv()
  @IsString()
  @MaxLength(200)
  @IsCanonicalCsv(PAYMENT_RESPONSE_STATUSES)
  status?: string;

  @ApiPropertyOptional({ description: 'Filter by one or more payment methods' })
  @IsOptional()
  @NormalizeCanonicalCsv()
  @IsString()
  @MaxLength(200)
  @IsCanonicalCsv(PAYMENT_RESPONSE_METHODS)
  method?: string;

  @ApiPropertyOptional({
    description: 'Inclusive lower bound on created_at (ISO 8601 timestamp)',
  })
  @IsOptional()
  @IsISO8601()
  start_date?: string;

  @ApiPropertyOptional({
    description: 'Inclusive upper bound on created_at (ISO 8601 timestamp)',
  })
  @IsOptional()
  @IsISO8601()
  end_date?: string;
}
