import { ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import {
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Matches,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { INVOICE_STATUSES } from '../invoice-status';
import {
  IsCanonicalCsv,
  NormalizeCanonicalCsv,
} from './canonical-csv-query.decorator';

/**
 * Invoice list query. Extends pagination with the invoice-specific filters so a
 * call like `?status=pending&start_date=...&term_id=...` validates cleanly —
 * binding the whole query to PaginationQueryDto alone rejects these as
 * non-whitelisted (400) under the global forbidNonWhitelisted ValidationPipe.
 * Mirrors PaymentsQueryDto; the handler binds a SINGLE @Query() DTO.
 */
export class InvoicesQueryDto extends OmitType(PaginationQueryDto, [
  'page',
  'before',
  'sort',
] as const) {
  @ApiPropertyOptional({ description: 'Filter by student id', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  student_id?: string;

  @ApiPropertyOptional({
    description: 'Filter by status (comma-separated, e.g. pending,partial)',
  })
  @IsOptional()
  @NormalizeCanonicalCsv()
  @IsString()
  @MaxLength(200)
  @IsCanonicalCsv(INVOICE_STATUSES)
  status?: string;

  @ApiPropertyOptional({
    description: 'Inclusive lower bound on issue_date (YYYY-MM-DD)',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true, strictSeparator: true })
  start_date?: string;

  @ApiPropertyOptional({
    description: 'Inclusive upper bound on issue_date (YYYY-MM-DD)',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true, strictSeparator: true })
  end_date?: string;

  @ApiPropertyOptional({ description: 'Filter by term id', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  term_id?: string;
}
