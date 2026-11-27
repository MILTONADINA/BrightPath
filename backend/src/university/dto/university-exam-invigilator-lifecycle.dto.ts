import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { TRANSITION_TARGETS } from '../university-exam-invigilator-lifecycle.helper';

/** POST /university/exams/invigilators/:id/transitions (FR-011). */
export class TransitionInvigilatorDto {
  @ApiProperty({
    description: 'Base lifecycle version read by the caller',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Max(100000)
  expected_version!: number;

  @ApiProperty({
    description: 'Target lifecycle state',
    enum: TRANSITION_TARGETS,
  })
  @IsIn(TRANSITION_TARGETS)
  to_status!: (typeof TRANSITION_TARGETS)[number];

  @ApiProperty({ description: 'Reason for the transition', maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

/** POST /university/exams/invigilators/:id/corrections (FR-011). */
export class CorrectInvigilatorDto {
  @ApiProperty({
    description: 'Base lifecycle version read by the caller',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Max(100000)
  expected_version!: number;

  @ApiProperty({
    description: 'The latest transition being corrected',
    format: 'uuid',
  })
  @IsUUID()
  corrects_transition_id!: string;

  @ApiProperty({ description: 'Reason for the correction', maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

/** POST /university/exams/invigilators/:id/replacement (FR-011). */
export class ReplaceInvigilatorDto {
  @ApiProperty({
    description: 'Base lifecycle version read by the caller',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Max(100000)
  expected_version!: number;

  @ApiProperty({ description: 'Replacement staff member', format: 'uuid' })
  @IsUUID()
  replacement_staff_id!: string;

  @ApiProperty({ description: 'Reason for the replacement', maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

/** POST /university/exams/invigilators/policy (FR-011 acknowledgment policy). */
export class SetInvigilatorPolicyDto {
  @ApiProperty({
    description:
      'When true, a replacement is refused unless the replacement invigilator has a recorded acknowledgment for the slot',
  })
  @IsBoolean()
  acknowledgment_required!: boolean;

  @ApiProperty({ description: 'Reason for the policy version', maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

/** POST /university/exams/invigilators/acknowledgments (FR-011). */
export class RecordInvigilatorAcknowledgmentDto {
  @ApiProperty({ description: 'Timetable slot', format: 'uuid' })
  @IsUUID()
  tertiary_exam_timetable_id!: string;

  @ApiProperty({ description: 'Acknowledging staff member', format: 'uuid' })
  @IsUUID()
  staff_id!: string;

  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}
