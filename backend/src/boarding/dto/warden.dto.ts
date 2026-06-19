import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, IsDateString, IsIn } from 'class-validator';

export class MarkHostelAttendanceDto {
  @ApiProperty({ description: 'Student ID', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ description: 'Attendance date', example: '2026-06-12' })
  @IsDateString()
  date!: string;

  @ApiProperty({
    description: 'Attendance status',
    enum: ['present', 'absent', 'late', 'excused'],
    example: 'present',
  })
  @IsIn(['present', 'absent', 'late', 'excused'])
  status!: 'present' | 'absent' | 'late' | 'excused';
}
