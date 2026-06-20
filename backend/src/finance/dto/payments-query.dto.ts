import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsISO8601, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

/**
 * Payments list query. Extends pagination with the payment-specific filters so
 * a call like `?status=pending&method=mpesa` validates cleanly — binding the
 * whole query to PaginationQueryDto alone rejects these as non-whitelisted
 * (400) under the global forbidNonWhitelisted ValidationPipe.
 */
export class PaymentsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Filter by student id' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  student_id?: string;

  @ApiPropertyOptional({
    description: 'Filter by status (comma-separated, e.g. pending,processing)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  status?: string;

  @ApiPropertyOptional({ description: 'Filter by payment method' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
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
