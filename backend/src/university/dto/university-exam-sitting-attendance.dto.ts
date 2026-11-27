import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsUUID } from 'class-validator';

export const SITTING_ATTENDANCE_STATUSES = [
  'present',
  'absent',
  'late',
] as const;
export type SittingAttendanceStatus =
  (typeof SITTING_ATTENDANCE_STATUSES)[number];

/** POST /university/exams/timetable/:id/attendance (FR-020 source). */
export class RecordSittingAttendanceDto {
  @ApiProperty({ description: 'Candidate registration', format: 'uuid' })
  @IsUUID()
  registration_id!: string;

  @ApiProperty({ enum: SITTING_ATTENDANCE_STATUSES })
  @IsIn([...SITTING_ATTENDANCE_STATUSES])
  attendance_status!: SittingAttendanceStatus;

  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}
