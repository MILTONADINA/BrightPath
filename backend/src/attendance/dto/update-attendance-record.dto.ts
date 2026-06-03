import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsDateString, IsOptional, IsEnum } from 'class-validator';

export class UpdateAttendanceRecordDto {
  @ApiPropertyOptional({ description: 'Updated date', example: '2026-03-20' })
  @IsOptional()
  @IsDateString()
  date?: string;

  @ApiPropertyOptional({
    description: 'Session type',
    enum: ['morning', 'afternoon', 'full_day', 'lesson'],
  })
  @IsOptional()
  @IsEnum(['morning', 'afternoon', 'full_day', 'lesson'])
  session_type?: string;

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
  notes?: string;
}
