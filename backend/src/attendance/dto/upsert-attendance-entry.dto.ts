import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsUUID, IsOptional, IsEnum } from 'class-validator';

export class UpsertAttendanceEntryDto {
  @ApiProperty({ description: 'Attendance record ID', format: 'uuid' })
  @IsUUID()
  attendance_record_id!: string;

  @ApiProperty({ description: 'Student ID', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({
    description: 'Attendance status',
    enum: ['present', 'absent', 'late', 'excused', 'half_day'],
  })
  @IsEnum(['present', 'absent', 'late', 'excused', 'half_day'])
  status!: string;

  @ApiPropertyOptional({ description: 'Notes or reason for absence' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({
    description: 'Arrival time (for late students)',
    example: '08:15',
  })
  @IsOptional()
  @IsString()
  arrival_time?: string;
}
