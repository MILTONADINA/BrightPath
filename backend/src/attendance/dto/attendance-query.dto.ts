import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { IsCalendarDate } from './is-calendar-date.validator';

// Extends PaginationQueryDto so page/limit are whitelisted on the SAME DTO. The
// handler must bind a single @Query() — two @Query() DTOs with
// forbidNonWhitelisted make each reject the other's params (e.g. pagination's
// DTO rejected class_id/date → 400).
export class AttendanceRecordsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Filter by class ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  class_id?: string;

  @ApiPropertyOptional({
    description: 'Filter by exact date',
    example: '2026-03-20',
  })
  @IsOptional()
  @IsCalendarDate()
  date?: string;

  @ApiPropertyOptional({
    description: 'Filter from date (inclusive)',
    example: '2026-03-01',
  })
  @IsOptional()
  @IsCalendarDate()
  startDate?: string;

  @ApiPropertyOptional({
    description: 'Filter to date (inclusive)',
    example: '2026-03-31',
  })
  @IsOptional()
  @IsCalendarDate()
  endDate?: string;
}

export class AttendanceStudentRecordsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Filter from date (inclusive)',
    example: '2026-03-01',
  })
  @IsOptional()
  @IsCalendarDate()
  fromDate?: string;

  @ApiPropertyOptional({
    description: 'Filter to date (inclusive)',
    example: '2026-03-31',
  })
  @IsOptional()
  @IsCalendarDate()
  toDate?: string;
}

export class AttendanceStatsQueryDto {
  @ApiPropertyOptional({
    description: 'Start date for stats range',
    example: '2026-01-01',
  })
  @IsOptional()
  @IsCalendarDate()
  startDate?: string;

  @ApiPropertyOptional({
    description: 'End date for stats range',
    example: '2026-03-31',
  })
  @IsOptional()
  @IsCalendarDate()
  endDate?: string;
}

export class AttendanceTrendsQueryDto {
  @ApiPropertyOptional({
    description: 'Number of days to analyze (default: 7)',
    example: 30,
    minimum: 1,
    maximum: 365,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  days?: number;
}

export class ClassStatsQueryDto {
  @ApiPropertyOptional({
    description: 'Date for class stats',
    example: '2026-03-20',
  })
  @IsOptional()
  @IsCalendarDate()
  date?: string;
}
