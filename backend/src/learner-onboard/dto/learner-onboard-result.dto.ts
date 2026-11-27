import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LEARNER_ONBOARD_MODES } from './learner-onboard.dto';

export class LearnerOnboardMembershipDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid' }) learner_id!: string;
  @ApiProperty({ format: 'uuid' }) cohort_version_id!: string;
  @ApiProperty({ format: 'uuid' }) calendar_version_id!: string;
  @ApiProperty({ example: '2027-01-11' }) effective_from!: string;
  @ApiProperty({ example: 'active' }) status!: string;
  @ApiProperty({ format: 'uuid' }) prerequisite_record_id!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

/** Outcome of one onboarding request (BP-LEARNER-ONBOARD-001). */
export class LearnerOnboardResultDto {
  @ApiProperty({ enum: LEARNER_ONBOARD_MODES }) mode!: string;

  @ApiProperty({
    enum: ['VALID', 'CREATED', 'RECONCILED', 'REPLAYED'],
    description:
      'VALID: the validation pass found no refusal and wrote nothing. CREATED / RECONCILED: the learner was created or matched by learner number, then enrolled. REPLAYED: the same intent already committed; no second effect.',
  })
  outcome!: string;

  @ApiPropertyOptional({ enum: ['CREATE', 'RECONCILE'] })
  learner_action?: string;

  @ApiProperty({
    format: 'uuid',
    nullable: true,
    type: String,
    description: 'Null on a validation pass that would create a new learner',
  })
  learner_id!: string | null;

  @ApiPropertyOptional({ type: LearnerOnboardMembershipDto })
  membership?: LearnerOnboardMembershipDto;
}
