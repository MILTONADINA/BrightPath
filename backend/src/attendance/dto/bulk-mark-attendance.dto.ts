import { ApiProperty } from '@nestjs/swagger';
import {
  IsUUID,
  IsDateString,
  IsArray,
  IsEnum,
  ArrayMinSize,
} from 'class-validator';

export class BulkMarkAttendanceDto {
  @ApiProperty({ description: 'Class ID', format: 'uuid' })
  @IsUUID()
  classId!: string;

  @ApiProperty({ description: 'Attendance date', example: '2026-03-20' })
  @IsDateString()
  date!: string;

  @ApiProperty({
    description: 'Array of student IDs to mark',
    type: [String],
    example: ['uuid-1', 'uuid-2'],
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('4', { each: true })
  studentIds!: string[];

  @ApiProperty({
    description: 'Status to assign to all listed students',
    enum: ['present', 'absent', 'late', 'excused'],
  })
  @IsEnum(['present', 'absent', 'late', 'excused'])
  status!: string;
}
