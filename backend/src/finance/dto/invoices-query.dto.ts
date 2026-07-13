import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

/**
 * Invoice list query. Extends pagination with the invoice-specific filters so a
 * call like `?status=pending&start_date=...&term_id=...` validates cleanly —
 * binding the whole query to PaginationQueryDto alone rejects these as
 * non-whitelisted (400) under the global forbidNonWhitelisted ValidationPipe.
 * Mirrors PaymentsQueryDto; the handler binds a SINGLE @Query() DTO.
 */
export class InvoicesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Filter by student id' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  student_id?: string;

  @ApiPropertyOptional({
    description: 'Filter by status (comma-separated, e.g. pending,partial)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  status?: string;

  @ApiPropertyOptional({
    description: 'Inclusive lower bound on issue_date (ISO 8601 timestamp)',
  })
  @IsOptional()
  @IsISO8601()
  start_date?: string;

  @ApiPropertyOptional({
    description: 'Inclusive upper bound on issue_date (ISO 8601 timestamp)',
  })
  @IsOptional()
  @IsISO8601()
  end_date?: string;

  @ApiPropertyOptional({ description: 'Filter by term id', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  term_id?: string;
}
