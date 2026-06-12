import { ApiProperty } from '@nestjs/swagger';
import {
  IsUUID,
  IsDateString,
  IsArray,
  IsEnum,
  ArrayMinSize,
  ArrayMaxSize,
} from 'class-validator';

export class BulkMarkAttendanceDto {
  @ApiProperty({ description: 'Class ID', format: 'uuid' })
  @IsUUID()
  classId!: string;

  @ApiProperty({ description: 'Attendance date', example: '2026-03-20' })
  @IsDateString()
  date!: string;

  // Capped: studentIds.length is used directly as the Prisma `take` for the
  // enrollment lookup AND fans out into the bulk write — bounding the array
  // bounds both the read and the amplified write (max one class roster).
  @ApiProperty({
    description: 'Array of student IDs to mark (max 100)',
    type: [String],
    example: ['uuid-1', 'uuid-2'],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsUUID('4', { each: true })
  studentIds!: string[];

  @ApiProperty({
    description: 'Status to assign to all listed students',
    enum: ['present', 'absent', 'late', 'excused'],
  })
  @IsEnum(['present', 'absent', 'late', 'excused'])
  status!: string;
}
