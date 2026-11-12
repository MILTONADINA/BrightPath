import { IsIn, IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { EXAM_MODES } from '../university-exam-mode.helper';

/** POST /university/exams/modes (FR-001). */
export class SetExamModeDto {
  @ApiProperty({ description: 'Examination mode', enum: EXAM_MODES })
  @IsIn(EXAM_MODES)
  exam_mode!: (typeof EXAM_MODES)[number];

  @ApiProperty({
    description: 'Activation decision for this mode only',
    enum: ['approve', 'withdraw'],
  })
  @IsIn(['approve', 'withdraw'])
  decision!: 'approve' | 'withdraw';

  @ApiProperty({
    description: 'Approval authority reference (policy or minute id)',
    maxLength: 200,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  authority_ref!: string;

  @ApiProperty({ description: 'Reason for the decision', maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}
