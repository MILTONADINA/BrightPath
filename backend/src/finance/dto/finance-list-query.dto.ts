import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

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
export class RefundsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by one status or a comma-separated status list',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  status?: string;
}
