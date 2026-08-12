import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

/** Pagination accepted by the statement-student selector. */
export class FinancePaginationQueryDto extends PaginationQueryDto {
  limit = 100;
}

export class FinanceStudentPaginationQueryDto extends FinancePaginationQueryDto {
  @ApiPropertyOptional({ description: 'School selected by the finance portal' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  school_id?: string;
}
