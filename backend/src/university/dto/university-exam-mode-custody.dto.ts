import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';
import { EXAM_MODES, type ExamMode } from '../university-exam-mode.helper';

/** POST /university/exams/mode-custody-profiles (FR-016). */
export class RecordModeCustodyProfileDto {
  @ApiProperty({ enum: EXAM_MODES })
  @IsIn(EXAM_MODES)
  exam_mode!: ExamMode;

  @ApiProperty({
    description:
      'Latest profile version for this mode the caller read (0 when none); a stale value is refused',
    minimum: 0,
  })
  @IsInt()
  @Min(0)
  @Max(100000)
  expected_version!: number;

  @ApiProperty({
    description: 'Reference to the custody policy for this mode',
    maxLength: 200,
  })
  @IsString()
  @Length(1, 200)
  custody_ref!: string;

  @ApiProperty({
    description: 'Reference to the identity check for this mode',
    maxLength: 200,
  })
  @IsString()
  @Length(1, 200)
  identity_ref!: string;

  @ApiProperty({
    description: 'Reference to accessible participation rules',
    maxLength: 200,
  })
  @IsString()
  @Length(1, 200)
  accessible_participation_ref!: string;

  @ApiProperty({ description: 'Reference to the timing rules', maxLength: 200 })
  @IsString()
  @Length(1, 200)
  timing_ref!: string;

  @ApiProperty({
    description: 'Reference to authorised submission and receipt',
    maxLength: 200,
  })
  @IsString()
  @Length(1, 200)
  submission_receipt_ref!: string;

  @ApiProperty({
    description: 'Reference to interruption recovery',
    maxLength: 200,
  })
  @IsString()
  @Length(1, 200)
  interruption_recovery_ref!: string;

  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}
