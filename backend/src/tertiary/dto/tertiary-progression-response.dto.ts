import { ApiProperty } from '@nestjs/swagger';

/**
 * Response shapes of the tertiary clearance, progression, award and deferral
 * commands and reads (INV-CONTRACT-023). Each class mirrors the exact object
 * its service returns (the mapper is named on each class); the per-controller
 * `*.response-shape.spec.ts` proves the property sets match.
 */

/** `clearanceView` (tertiary-clearance-view.helper.ts). */
export class TertiaryClearanceView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) kind!: string;
  @ApiProperty({ type: String }) status!: string;
  @ApiProperty({ type: String, nullable: true })
  restriction_scope!: string | null;
  @ApiProperty({ type: String, nullable: true }) notice_ref!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  appeal_until!: string | null;
  @ApiProperty({ type: 'integer' }) version_no!: number;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_id!: string | null;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

/** `progressionView` (tertiary-progression-view.helper.ts). */
export class TertiaryProgressionDecisionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) kind!: string;
  @ApiProperty({ type: String }) outcome_code!: string;
  @ApiProperty({ type: 'integer' }) version_no!: number;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_id!: string | null;
  @ApiProperty({ type: String }) notice_ref!: string;
  @ApiProperty({ type: String, format: 'date-time' }) appeal_until!: string;
  @ApiProperty({ type: String, format: 'date', nullable: true })
  support_start!: string | null;
  @ApiProperty({ type: String, format: 'date', nullable: true })
  support_end!: string | null;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

/** One attempt kept as classification provenance. */
export class TertiaryClassificationAttemptView {
  @ApiProperty({ type: 'integer' }) attempt_no!: number;
  @ApiProperty({ type: String, description: 'Exact decimal score' })
  score!: string;
}

/** One course of `classifyAward` provenance (tertiary-progression-rules.helper.ts). */
export class TertiaryClassificationCourseView {
  @ApiProperty({ type: String }) course_ref!: string;
  @ApiProperty({ type: String }) treatment!: string;
  @ApiProperty({ type: String, description: 'Exact decimal counted score' })
  counted!: string;
  @ApiProperty({ type: [TertiaryClassificationAttemptView] })
  attempts!: TertiaryClassificationAttemptView[];
}

/** `TertiaryAwardClassificationService.classify`. */
export class TertiaryAwardClassificationView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) learner_ref!: string;
  @ApiProperty({ type: String }) award_ref!: string;
  @ApiProperty({ type: String }) scale_version!: string;
  @ApiProperty({ type: String }) rounding_version!: string;
  @ApiProperty({ type: String }) repeat_treatment!: string;

  @ApiProperty({
    type: String,
    description: 'Exact decimal (numeric(9,4) column) as a string',
  })
  final_score!: string;

  @ApiProperty({ type: String }) class_code!: string;
  @ApiProperty({ type: [TertiaryClassificationCourseView] })
  provenance!: TertiaryClassificationCourseView[];
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

/** `TertiaryAwardService.record`. */
export class TertiaryAwardView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) classification_id!: string;
  @ApiProperty({ type: String }) learner_ref!: string;
  @ApiProperty({ type: String }) award_ref!: string;
  @ApiProperty({ type: 'integer' }) version_no!: number;
  @ApiProperty({ type: String, format: 'date' }) awarded_on!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_id!: string | null;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

/** `deferralView` (tertiary-deferral.service.ts): deferral and reinstatement. */
export class TertiaryDeferralDecisionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) kind!: string;
  @ApiProperty({ type: String }) outcome!: string;
  @ApiProperty({ type: String, format: 'date' }) effective_from!: string;
  @ApiProperty({ type: String, format: 'date', nullable: true })
  effective_to!: string | null;
  @ApiProperty({ type: String }) notice_ref!: string;
  @ApiProperty({ type: String, format: 'date-time' }) appeal_until!: string;
  @ApiProperty({ type: 'integer' }) version_no!: number;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_id!: string | null;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

/** `deferralVisibility` minimal status (no protected reason or consequences). */
export class TertiaryProgrammeStatusView {
  @ApiProperty({ type: String, enum: ['DEFERRED', 'ACTIVE'] }) state!: string;
  @ApiProperty({ type: String, format: 'date', nullable: true })
  effective_from!: string | null;
  @ApiProperty({ type: String, format: 'date', nullable: true })
  effective_to!: string | null;
}

/** `TertiaryDeferralReadService.reason`: the protected reason row. */
export class TertiaryDeferralReasonView {
  @ApiProperty({ type: String, format: 'uuid' }) deferral_id!: string;
  @ApiProperty({ type: String }) reason_text!: string;
  @ApiProperty({ type: String, nullable: true }) evidence_ref!: string | null;
}
