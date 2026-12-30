import { ApiProperty } from '@nestjs/swagger';

/**
 * Gate [56] / INV-CONTRACT-023 response DTOs of the feature 67 discussion and
 * unlocking routes. Each class mirrors one mapper field for field; none of
 * them is a request DTO.
 */

const LMS_DISCUSSION_OPERATIONS = [
  'draft',
  'publish',
  'reply',
  'report',
  'quarantine',
  'block',
  'escalate',
  'correct',
  'appeal',
  'pin',
  'lock',
  'unlock',
  'endorse',
];

/** One recorded discussion transition (lmsTransitionView); a replay returns the stored one. */
export class LmsDiscussionTransitionViewDto {
  @ApiProperty({ type: String, format: 'uuid' })
  transition_id!: string;

  @ApiProperty({ type: String, enum: LMS_DISCUSSION_OPERATIONS })
  operation!: string;

  @ApiProperty({ type: String, enum: ['topic', 'contribution', 'participant'] })
  object_kind!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  object_id!: string;

  @ApiProperty({ type: 'integer' })
  base_version!: number;

  @ApiProperty({ type: 'integer' })
  result_version!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  recorded_at!: string;
}

/** Safeguarding escalation (caseView): only the opaque case id and the transition. */
export class LmsDiscussionSafeguardingCaseViewDto {
  @ApiProperty({ type: String, description: 'Opaque safeguarding case id' })
  case_id!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  transition_id!: string;
}

/** One retention run (LmsRetentionRunView): per-copy outcome counts of this batch. */
export class LmsDiscussionRetentionRunViewDto {
  @ApiProperty({ type: String, format: 'uuid' })
  plan_id!: string;

  @ApiProperty({ type: 'integer' })
  completed!: number;

  @ApiProperty({ type: 'integer' })
  excepted!: number;

  @ApiProperty({ type: 'integer' })
  remaining!: number;
}

/** PUT /lms/courses/:id/prerequisites: the saved (or replayed) graph version. */
export class LmsUnlockingGraphVersionViewDto {
  @ApiProperty({ type: 'integer' })
  graph_version!: number;

  @ApiProperty({ type: String, format: 'uuid' })
  course_id!: string;
}

/** POST /lms/courses/:id/overrides: the recorded (or replayed) override. */
export class LmsUnlockingOverrideViewDto {
  @ApiProperty({ type: String, format: 'uuid' })
  override_id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_id!: string | null;
}
