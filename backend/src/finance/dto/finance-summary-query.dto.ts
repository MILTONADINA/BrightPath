import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsUUID, Matches } from 'class-validator';
import { IsDateOnOrAfter } from '../../common/is-date-on-or-after.decorator';

/** Validated school and invoice-cohort window for GET /finance/summary. */
export class FinanceSummaryQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organizationId?: string;

  @ApiPropertyOptional({ example: '2026-03-01' })
  @IsOptional()
  @IsDateString(
    { strict: true, strictSeparator: true },
    { message: 'startDate must be a valid calendar date' },
  )
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'startDate must be a calendar date in YYYY-MM-DD form',
  })
  startDate?: string;

  @ApiPropertyOptional({ example: '2026-03-31' })
  @IsOptional()
  @IsDateString(
    { strict: true, strictSeparator: true },
    { message: 'endDate must be a valid calendar date' },
  )
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'endDate must be a calendar date in YYYY-MM-DD form',
  })
  @IsDateOnOrAfter('startDate', {
    message: 'endDate must be on or after startDate',
  })
  endDate?: string;
}
