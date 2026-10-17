import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsDateString,
  IsOptional,
  IsEnum,
  MaxLength,
} from 'class-validator';
import { IsReasonableDate } from './is-reasonable-date.validator';

export class UpdateAttendanceRecordDto {
  @ApiPropertyOptional({ description: 'Updated date', example: '2026-03-20' })
  @IsOptional()
  @IsDateString()
  @IsReasonableDate()
  date?: string;

  @ApiPropertyOptional({
    description: 'Status of the record',
    enum: ['draft', 'submitted', 'approved'],
  })
  @IsOptional()
  @IsEnum(['draft', 'submitted', 'approved'])
  status?: string;

  @ApiPropertyOptional({ description: 'Notes or comments' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}
