import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** One learner's outcome in an onboarding batch. `row` is the request index. */
export class LearnerOnboardingOutcomeDto {
  @ApiProperty({
    description: 'Zero-based index of the learner in the request',
    example: 0,
  })
  row!: number;

  @ApiProperty({
    description: 'The intent id the client sent for this learner',
    format: 'uuid',
  })
  intent_id!: string;

  @ApiProperty({
    description:
      'created: learner written now. already_recorded: intent committed earlier with the same data (restart). refused: not written; see reason',
    enum: ['created', 'already_recorded', 'refused'],
  })
  outcome!: 'created' | 'already_recorded' | 'refused';

  @ApiPropertyOptional({
    description: 'Learner id when created or already_recorded',
    format: 'uuid',
  })
  student_id?: string;

  @ApiPropertyOptional({
    description: 'Why the learner was refused',
    enum: ['intent_conflict', 'admission_number_taken', 'seat_quota_exhausted'],
  })
  reason?:
    'intent_conflict' | 'admission_number_taken' | 'seat_quota_exhausted';
}

/** Result of a learner onboarding batch: totals and one outcome per learner. */
export class LearnerOnboardingBatchResponseDto {
  @ApiProperty({ description: 'Learners created by this request', example: 0 })
  created!: number;

  @ApiProperty({
    description: 'Learners already recorded under the same intent',
    example: 0,
  })
  already_recorded!: number;

  @ApiProperty({ description: 'Learners not written', example: 0 })
  refused!: number;

  @ApiProperty({
    description: 'One outcome per request item, in request order',
    type: [LearnerOnboardingOutcomeDto],
  })
  learners!: LearnerOnboardingOutcomeDto[];
}
