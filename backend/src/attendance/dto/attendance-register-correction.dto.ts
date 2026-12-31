import {
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Length,
  Matches,
  Min,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/** The statuses a register entry holds (UpsertAttendanceEntryDto). */
export const REGISTER_MARK_STATUSES = [
  'present',
  'absent',
  'late',
  'excused',
  'half_day',
] as const;

/** A reasoned correction of one stored mark of a submitted register. */
export class CorrectRegisterMarkDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay returns the same version',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({
    example: 1,
    minimum: 1,
    description:
      'version_no of the mark the caller saw: 1 is the stored mark, n is correction n. A stale base is refused with ATTENDANCE_CORRECTION_CONFLICT.',
  })
  @IsInt()
  @Min(1)
  base_version_no!: number;

  // version_no alone does not move when the stored entry is edited in place
  // (attendance-9), so the caller also names the mark it saw.
  @ApiProperty({
    enum: REGISTER_MARK_STATUSES,
    description:
      'The mark the caller saw at base_version_no. A correction of another mark is refused with ATTENDANCE_CORRECTION_CONFLICT.',
  })
  @IsIn(REGISTER_MARK_STATUSES)
  base_status!: (typeof REGISTER_MARK_STATUSES)[number];

  @ApiProperty({ enum: REGISTER_MARK_STATUSES })
  @IsIn(REGISTER_MARK_STATUSES)
  status!: (typeof REGISTER_MARK_STATUSES)[number];

  @ApiProperty({ minLength: 1, maxLength: 500 })
  @IsString()
  @Length(1, 500)
  @Matches(/\S/, { message: 'reason must not be blank' })
  reason!: string;
}

/** A reasoned return of an approved register to submitted. */
export class ReopenRegisterDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay never reopens a second time',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ minLength: 1, maxLength: 500 })
  @IsString()
  @Length(1, 500)
  @Matches(/\S/, { message: 'reason must not be blank' })
  reason!: string;
}

export class RegisterCorrectionViewDto {
  @ApiProperty({ format: 'uuid' })
  correction_id!: string;

  @ApiProperty({ format: 'uuid' })
  record_id!: string;

  @ApiProperty({ format: 'uuid' })
  student_id!: string;

  @ApiProperty({ format: 'uuid' })
  intent_id!: string;

  @ApiProperty({ minimum: 2 })
  version_no!: number;

  @ApiProperty({ enum: REGISTER_MARK_STATUSES })
  status!: string;

  @ApiProperty({ description: 'The mark this version superseded' })
  previous_status!: string;

  @ApiProperty()
  reason!: string;

  @ApiProperty({ format: 'uuid' })
  corrected_by!: string;

  @ApiProperty({ format: 'date-time' })
  corrected_at!: string;
}

export class RegisterReopeningViewDto {
  @ApiProperty({ format: 'uuid' })
  reopening_id!: string;

  @ApiProperty({ format: 'uuid' })
  record_id!: string;

  @ApiProperty({ format: 'uuid' })
  intent_id!: string;

  @ApiProperty({
    enum: ['submitted'],
    description: 'The status this reopening set',
  })
  status!: string;

  @ApiProperty()
  reason!: string;

  @ApiProperty({ format: 'uuid' })
  reopened_by!: string;

  @ApiProperty({ format: 'date-time' })
  reopened_at!: string;
}
