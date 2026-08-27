import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import {
  IsCanonicalCsv,
  NormalizeCanonicalCsv,
} from './canonical-csv-query.decorator';
import { REFUND_RESPONSE_STATUSES } from './payment-response-vocabulary';

/** Pagination and filters accepted by GET /finance/fee-structures. */
export class FeeStructuresQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by academic year',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  academic_year_id?: string;

  @ApiPropertyOptional({ description: 'Filter by grade level', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  grade_level_id?: string;
}

/** Pagination and filters accepted by GET /finance/refunds. */
export class RefundsQueryDto {
  @ApiPropertyOptional({ default: 25, minimum: 1, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  limit?: number = 25;

  @ApiPropertyOptional({ description: 'Opaque cursor from the previous page' })
  @IsOptional()
  @IsString()
  @MaxLength(4096)
  after?: string;

  @ApiPropertyOptional({
    description: 'Filter by one status or a comma-separated status list',
  })
  @IsOptional()
  @NormalizeCanonicalCsv()
  @IsString()
  @MaxLength(255)
  @IsCanonicalCsv(REFUND_RESPONSE_STATUSES)
  status?: string;
}
