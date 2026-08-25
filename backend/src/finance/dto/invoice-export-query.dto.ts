import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, Matches } from 'class-validator';

/**
 * Query filter for GET /finance/invoices/export. Routes fromDate/toDate through
 * the global ValidationPipe so a malformed date (e.g. ?fromDate=notadate) is
 * rejected with a clean 400 instead of becoming an Invalid Date that throws
 * when Prisma serializes the issue_date filter (500). Mirrors
 * AttendanceStatsQueryDto. The handler binds a SINGLE @Query() DTO.
 */
export class InvoiceExportQueryDto {
  @ApiPropertyOptional({
    description: 'Inclusive lower bound on issue_date',
    example: '2026-01-01',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true, strictSeparator: true })
  fromDate?: string;

  @ApiPropertyOptional({
    description: 'Inclusive upper bound on issue_date',
    example: '2026-12-31',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true, strictSeparator: true })
  toDate?: string;
}
