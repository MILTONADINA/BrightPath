import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsUUID, IsDateString, IsOptional, IsEnum } from 'class-validator';

export class CreateAttendanceRecordDto {
  @ApiProperty({ description: 'Class ID', format: 'uuid' })
  @IsUUID()
  class_id: string;

  @ApiProperty({ description: 'Date of attendance', example: '2026-03-20' })
  @IsDateString()
  date: string;

  @ApiPropertyOptional({ description: 'Academic term ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  term_id?: string;

  @ApiPropertyOptional({ description: 'Session type', enum: ['morning', 'afternoon', 'full_day', 'lesson'] })
  @IsOptional()
  @IsEnum(['morning', 'afternoon', 'full_day', 'lesson'])
  session_type?: string;

  @ApiPropertyOptional({ description: 'Subject ID (if lesson-level attendance)', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  subject_id?: string;

  @ApiPropertyOptional({ description: 'Notes or comments' })
  @IsOptional()
  @IsString()
  notes?: string;
}
