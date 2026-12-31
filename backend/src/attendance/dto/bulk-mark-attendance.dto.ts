import { CanonicalUuid } from '../../common/validation/canonical-uuid';
import { ApiProperty } from '@nestjs/swagger';
import {
  IsUUID,
  IsDateString,
  IsArray,
  IsEnum,
  ArrayMinSize,
  ArrayMaxSize,
} from 'class-validator';
import { IsReasonableDate } from './is-reasonable-date.validator';

export class BulkMarkAttendanceDto {
  @ApiProperty({ description: 'Class ID', format: 'uuid' })
  @CanonicalUuid()
  @IsUUID()
  classId!: string;

  @ApiProperty({
    description: 'Attendance date (within last 2 years, not future)',
    example: '2026-03-20',
  })
  @IsDateString()
  // A future date must not persist a bulk roster of attendance and fan out
  // guardian absence notifications for a day that has not happened.
  @IsReasonableDate()
  date!: string;

  // Capped: studentIds bounds both the class-scoped enrollment candidate set
  // and the amplified write fan-out (max one class roster).
  @ApiProperty({
    description: 'Array of student IDs to mark (max 100)',
    type: [String],
    example: ['uuid-1', 'uuid-2'],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @CanonicalUuid()
  @IsUUID('4', { each: true })
  studentIds!: string[];

  @ApiProperty({
    description: 'Status to assign to all listed students',
    enum: ['present', 'absent', 'late', 'excused'],
  })
  @IsEnum(['present', 'absent', 'late', 'excused'])
  status!: string;
}
