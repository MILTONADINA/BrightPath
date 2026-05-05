import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID, IsDateString } from 'class-validator';

export class AttendanceRecordsQueryDto {
  @ApiPropertyOptional({ description: 'Filter by class ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  class_id?: string;

  @ApiPropertyOptional({
    description: 'Filter by exact date',
    example: '2026-03-20',
  })
  @IsOptional()
  @IsDateString()
  date?: string;

  @ApiPropertyOptional({
    description: 'Filter from date (inclusive)',
    example: '2026-03-01',
  })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({
    description: 'Filter to date (inclusive)',
    example: '2026-03-31',
  })
  @IsOptional()
  @IsDateString()
  endDate?: string;
}

export class AttendanceStatsQueryDto {
  @ApiPropertyOptional({
    description: 'Start date for stats range',
    example: '2026-01-01',
  })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({
    description: 'End date for stats range',
    example: '2026-03-31',
  })
  @IsOptional()
  @IsDateString()
  endDate?: string;
}

export class AttendanceTrendsQueryDto {
  @ApiPropertyOptional({
    description: 'Number of days to analyze (default: 7)',
    example: '30',
  })
  @IsOptional()
  days?: string;
}

export class ClassStatsQueryDto {
  @ApiPropertyOptional({
    description: 'Date for class stats',
    example: '2026-03-20',
  })
  @IsOptional()
  @IsDateString()
  date?: string;
}
