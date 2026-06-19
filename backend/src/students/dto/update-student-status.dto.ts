import { IsString, IsIn, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

// students.current_status is VarChar(50). 'enrolled' is included because the
// read/enroll paths persist it as a valid status; omitting it here would 400 a
// legitimate value.
export const STUDENT_STATUSES = [
  'active',
  'inactive',
  'enrolled',
  'graduated',
  'transferred',
  'withdrawn',
  'suspended',
] as const;

export class UpdateStudentStatusDto {
  @ApiProperty({
    description:
      'New status for the student (e.g. active, inactive, graduated)',
    enum: STUDENT_STATUSES,
  })
  @IsString()
  @MaxLength(50)
  @IsIn(STUDENT_STATUSES)
  status!: string;
}
