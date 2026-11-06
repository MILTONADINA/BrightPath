import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsDateString,
  IsOptional,
  IsEnum,
  MaxLength,
} from 'class-validator';
import { IsReasonableDate } from './is-reasonable-date.validator';
import { ATTENDANCE_RECORD_CALLER_STATUSES } from '../attendance-record-status';

export class UpdateAttendanceRecordDto {
  @ApiPropertyOptional({ description: 'Updated date', example: '2026-03-20' })
  @IsOptional()
  @IsDateString()
  @IsReasonableDate()
  date?: string;

  @ApiPropertyOptional({
    description:
      "Requested status. 'completed' is set only by the bulk-mark path once every entry is written.",
    enum: [...ATTENDANCE_RECORD_CALLER_STATUSES],
  })
  @IsOptional()
  @IsEnum([...ATTENDANCE_RECORD_CALLER_STATUSES])
  status?: string;

  @ApiPropertyOptional({ description: 'Notes or comments' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}
