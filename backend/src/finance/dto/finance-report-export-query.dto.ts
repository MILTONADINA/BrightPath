import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, Matches } from 'class-validator';

const CALENDAR_DAY = /^\d{4}-\d{2}-\d{2}$/;

export class FinanceReportExportQueryDto {
  @ApiPropertyOptional({
    format: 'date',
    example: '2026-01-01',
    description: 'First tenant-local calendar day included in the report',
  })
  @IsOptional()
  @Matches(CALENDAR_DAY, { message: 'start_date must be YYYY-MM-DD' })
  @IsDateString({ strict: true })
  start_date?: string;

  @ApiPropertyOptional({
    format: 'date',
    example: '2026-12-31',
    description: 'Last tenant-local calendar day included in the report',
  })
  @IsOptional()
  @Matches(CALENDAR_DAY, { message: 'end_date must be YYYY-MM-DD' })
  @IsDateString({ strict: true })
  end_date?: string;
}
