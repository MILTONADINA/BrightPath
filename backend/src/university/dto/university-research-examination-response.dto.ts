import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Response shapes of the university research proposal, review, examination,
 * submission and result routes (INV-CONTRACT-023). Each class names the mapper
 * it mirrors; the per-controller `*.response-shape.spec.ts` proves the
 * property sets match. Mapper `Date` values serialize as ISO date-times.
 */

/** `proposalVersionView` (university-research-proposal-version.helper.ts). */
export class UniversityResearchProposalVersionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) project_id!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String }) content_digest!: string;
  @ApiProperty({ type: String }) transition!: string;
  @ApiProperty({ type: String }) provenance!: string;
  @ApiProperty({ type: String, format: 'date-time' }) recorded_at!: string;
}

/** `UniversityResearchProposalVersionService.listVersions` (offset page). */
export class UniversityResearchProposalVersionPageView {
  @ApiProperty({ type: [UniversityResearchProposalVersionView] })
  items!: UniversityResearchProposalVersionView[];
  @ApiProperty({ type: 'integer' }) limit!: number;
  @ApiProperty({ type: 'integer' }) offset!: number;
}

/** `reviewView` (university-research-review.helper.ts). */
export class UniversityResearchReviewView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) project_id!: string;
  @ApiProperty({ type: 'integer' }) examined_version!: number;
  @ApiProperty({ type: String }) decision!: string;
  @ApiProperty({ type: String }) appeal_state!: string;
  @ApiProperty({ type: [String] }) feedback_audiences!: string[];
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `UniversityResearchReviewService.feedbackFor`. */
export class UniversityResearchReviewFeedbackView {
  @ApiProperty({ type: UniversityResearchReviewView })
  review!: UniversityResearchReviewView;

  @ApiProperty({
    type: String,
    enum: ['student_self', 'supervisor_assigned', 'registrar_scope'],
  })
  audience!: string;

  @ApiProperty({ type: [String] }) reasons!: string[];
  @ApiProperty({ type: String }) appeal_state!: string;
}

/** `correctionView` (university-research-review-correction.helper.ts). */
export class UniversityResearchReviewCorrectionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) review_id!: string;
  @ApiProperty({ type: String }) kind!: string;
  @ApiProperty({ type: [String] }) reasons!: string[];
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;

  @ApiProperty({
    type: Boolean,
    description: 'Always false: a correction never grants collection',
  })
  implies_collection!: boolean;
}

/** `UniversityResearchReviewCorrectionService.recordCorrection` (`result`). */
export class UniversityResearchReviewCorrectionResultView {
  @ApiProperty({ type: UniversityResearchReviewCorrectionView })
  correction!: UniversityResearchReviewCorrectionView;
  @ApiProperty({ type: String }) original_decision!: string;
  @ApiProperty({ type: Boolean, description: 'Always false' })
  implies_collection!: boolean;
}

/** `UniversityResearchReviewCorrectionService.listCorrections` (offset page). */
export class UniversityResearchReviewCorrectionPageView {
  @ApiProperty({ type: [UniversityResearchReviewCorrectionView] })
  items!: UniversityResearchReviewCorrectionView[];
  @ApiProperty({ type: 'integer' }) limit!: number;
  @ApiProperty({ type: 'integer' }) offset!: number;
}

/** `submissionView` (university-research-submission.helper.ts). */
export class UniversityResearchThesisSubmissionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) project_id!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String }) receipt_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `correctionView` (university-research-correction.helper.ts). */
export class UniversityResearchCorrectionCycleView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) project_id!: string;
  @ApiProperty({ type: 'integer' }) base_version!: number;
  @ApiProperty({ type: 'integer' }) resubmitted_version!: number;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `minimisedExaminerView` (research-examination.helper.ts). */
export class UniversityResearchMinimisedExaminerView {
  @ApiProperty({ type: String, description: 'First 8 characters of the id' })
  examinerRef!: string;
  @ApiProperty({ type: String, enum: ['examination'] }) purpose!: string;
}

/** `examinerAppointmentView` (university-research-examiner.helper.ts). */
export class UniversityResearchExaminerAppointmentView {
  @ApiPropertyOptional({ type: String, format: 'uuid' })
  organization_id?: string;
  @ApiPropertyOptional({ type: String, format: 'uuid' }) acted_by?: string;
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) project_id!: string;
  @ApiProperty({ type: UniversityResearchMinimisedExaminerView })
  examiner!: UniversityResearchMinimisedExaminerView;
  @ApiProperty({ type: Boolean }) external!: boolean;
  @ApiProperty({ type: 'integer' }) rule_version!: number;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `defenceView` (university-research-defence.helper.ts). */
export class UniversityResearchDefenceView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) project_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) defence_interval_id!: string;
  @ApiProperty({ type: String }) attendance!: string;
  @ApiProperty({ type: String }) vocabulary_version!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `decisionView` (university-research-defence.helper.ts). */
export class UniversityResearchExaminationDecisionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) project_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) defence_record_id!: string;
  @ApiProperty({ type: String }) label!: string;
  @ApiProperty({ type: String }) vocabulary_version!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** One reason of `resultView` (university-research-result.helper.ts). */
export class UniversityResearchResultReasonView {
  @ApiProperty({ type: String }) text!: string;
  @ApiProperty({ type: String }) source_ref!: string;
}

/** `resultView` (university-research-result.helper.ts). */
export class UniversityResearchResultView {
  @ApiPropertyOptional({ type: String, format: 'uuid' })
  organization_id?: string;
  @ApiPropertyOptional({ type: String, format: 'uuid' }) acted_by?: string;
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) project_id!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String }) outcome_label!: string;
  @ApiProperty({ type: [UniversityResearchResultReasonView] })
  reasons!: UniversityResearchResultReasonView[];
  @ApiProperty({ type: String }) award_projection!: string;
  @ApiProperty({ type: String, format: 'uuid' }) issued_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}
