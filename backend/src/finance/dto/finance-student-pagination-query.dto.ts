import { ApiProperty, ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

/** Pagination accepted by the statement-student selector. */
export class FinancePaginationQueryDto extends PaginationQueryDto {
  limit = 100;
}

export class FinanceStudentPaginationQueryDto extends OmitType(
  FinancePaginationQueryDto,
  ['page', 'before', 'sort'] as const,
) {
  @ApiPropertyOptional({ description: 'School selected by the finance portal' })
  @IsOptional()
  @IsUUID()
  school_id?: string;
}

export class FinanceTermReportQueryDto extends FinancePaginationQueryDto {
  @ApiProperty({ description: 'Term whose invoice ledger is being reported' })
  @IsUUID()
  termId!: string;
}
