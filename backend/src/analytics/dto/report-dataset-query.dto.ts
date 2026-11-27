import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsUUID, Matches } from 'class-validator';
import { IsDateOnOrAfter } from '../../common/is-date-on-or-after.decorator';

const CALENDAR_DAY = /^\d{4}-\d{2}-\d{2}$/;

export class AttendanceReportQueryDto {
  @ApiProperty({
    description: 'Class section whose current roster is being reported',
    format: 'uuid',
  })
  @IsUUID()
  classSectionId!: string;

  @ApiProperty({
    description: 'Inclusive first attendance calendar day (YYYY-MM-DD)',
    example: '2026-08-01',
  })
  @IsDateString(
    { strict: true, strictSeparator: true },
    { message: 'startDate must be a valid calendar date' },
  )
  @Matches(CALENDAR_DAY, {
    message: 'startDate must be a calendar date in YYYY-MM-DD form',
  })
  startDate!: string;

  @ApiProperty({
    description: 'Inclusive last attendance calendar day (YYYY-MM-DD)',
    example: '2026-08-14',
  })
  @IsDateString(
    { strict: true, strictSeparator: true },
    { message: 'endDate must be a valid calendar date' },
  )
  @Matches(CALENDAR_DAY, {
    message: 'endDate must be a calendar date in YYYY-MM-DD form',
  })
  @IsDateOnOrAfter('startDate', {
    message: 'endDate must be on or after startDate',
  })
  endDate!: string;
}

export class ClassPerformanceReportQueryDto {
  @ApiProperty({
    description: 'Class section whose performance is being reported',
    format: 'uuid',
  })
  @IsUUID()
  classSectionId!: string;

  @ApiProperty({
    description: 'Academic year that owns the included terms and enrollments',
    format: 'uuid',
  })
  @IsUUID()
  academicYearId!: string;
}
