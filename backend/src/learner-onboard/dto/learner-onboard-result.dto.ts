import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LEARNER_ONBOARD_MODES } from './learner-onboard.dto';

/**
 * Outcome of one onboarding request (BP-LEARNER-ONBOARD-001). Onboarding creates a
 * learner record only: no membership, file, guardian, payer, login or history is part
 * of the result (PRODUCT_SPEC S:1036; enrolment is BP-ENROLMENT-CREATE-001).
 */
export class LearnerOnboardResultDto {
  @ApiProperty({ enum: LEARNER_ONBOARD_MODES }) mode!: string;

  @ApiProperty({
    enum: ['VALID', 'CREATED', 'REPLAYED'],
    description:
      'VALID: the validation pass found no refusal and wrote nothing. CREATED: the learner record was created. REPLAYED: the same intent already committed; no second effect.',
  })
  outcome!: string;

  @ApiPropertyOptional({ enum: ['CREATE'] })
  learner_action?: string;

  @ApiProperty({
    format: 'uuid',
    nullable: true,
    type: String,
    description: 'Null on a validation pass; the learner id on a commit',
  })
  learner_id!: string | null;
}
