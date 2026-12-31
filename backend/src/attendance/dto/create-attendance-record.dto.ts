import { CanonicalUuid } from '../../common/validation/canonical-uuid';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsDateString,
  IsOptional,
  MaxLength,
} from 'class-validator';
import { IsReasonableDate } from './is-reasonable-date.validator';

export class CreateAttendanceRecordDto {
  @ApiProperty({ description: 'Class ID', format: 'uuid' })
  @CanonicalUuid()
  @IsUUID()
  class_id!: string;

  @ApiProperty({
    description: 'Date of attendance (must be within last 2 years, not future)',
    example: '2026-03-20',
  })
  @IsDateString()
  @IsReasonableDate()
  date!: string;

  @ApiPropertyOptional({ description: 'Academic term ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  term_id?: string;

  @ApiPropertyOptional({
    description: 'Subject ID (if lesson-level attendance)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  subject_id?: string;

  @ApiPropertyOptional({ description: 'Notes or comments' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}
