import { ApiProperty } from '@nestjs/swagger';
import { REGISTRATION_COVERAGE_FAMILIES } from '../../academic/tertiary-registration.helper';

/**
 * 2xx bodies of the university-hosted tertiary registration, prerequisite,
 * section, waitlist and coverage routes (INV-CONTRACT-023). Each class names
 * the service result it mirrors; the controllers' `*.response-shape.spec.ts`
 * prove the property sets against the real services.
 */

const OUTCOMES = [
  'met',
  'unmet',
  'waived',
  'appeal_required',
  'stale_catalogue',
];

export class UniversityTertiaryPrerequisiteEvidenceView {
  @ApiProperty({ type: String }) courseCode!: string;
  @ApiProperty({ type: 'integer' }) achievementVersion!: number;
  @ApiProperty({ type: String, required: false })
  transferEquivalencyId?: string;
}

/** `ExplainedDecision` (university-prerequisite-evaluation.helper.ts). */
export class UniversityTertiaryPrerequisiteDecisionView {
  @ApiProperty({ type: String }) course_key!: string;
  @ApiProperty({ type: String, enum: OUTCOMES }) outcome!: string;
  @ApiProperty({ type: 'integer' }) ruleVersion!: number;
  @ApiProperty({ type: 'integer' }) catalogueVersion!: number;
  @ApiProperty({ type: [UniversityTertiaryPrerequisiteEvidenceView] })
  evidence!: UniversityTertiaryPrerequisiteEvidenceView[];
  @ApiProperty({ type: String }) correction!: string;
}

/** `evaluationResult` (university-prerequisite-evaluation.helper.ts). */
export class UniversityTertiaryPrerequisiteEvaluationView {
  @ApiProperty({ type: String, enum: ['evaluated', 'replayed'] })
  status!: string;
  @ApiProperty({ type: String }) decision_id!: string;
  @ApiProperty({ type: String }) course_key!: string;
  @ApiProperty({ type: 'integer' }) course_version!: number;
  @ApiProperty({ type: String, enum: OUTCOMES }) outcome!: string;
  @ApiProperty({ type: 'integer' }) catalogue_version!: number;
  @ApiProperty({ type: 'integer' }) live_catalogue_version!: number;
  @ApiProperty({ type: [UniversityTertiaryPrerequisiteDecisionView] })
  decisions!: UniversityTertiaryPrerequisiteDecisionView[];
}

export class UniversityTertiaryDraftSelectionView {
  @ApiProperty({ type: String }) offering_id!: string;
  @ApiProperty({ type: String, nullable: true, required: false })
  section_id?: string | null;
}

export class UniversityTertiaryDraftView {
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String }) choice_mode!: string;
  @ApiProperty({ type: String }) programme_key!: string;
  @ApiProperty({ type: String }) period_key!: string;
  @ApiProperty({ type: [UniversityTertiaryDraftSelectionView] })
  selections!: UniversityTertiaryDraftSelectionView[];
  @ApiProperty({ type: Boolean }) discarded!: boolean;
}

export class UniversityTertiaryDraftLoadView {
  @ApiProperty({ type: 'integer' }) course_count!: number;
  @ApiProperty({ type: 'integer' }) credit_hundredths!: number;
  @ApiProperty({ type: 'integer' }) contact_hundredths!: number;
}

/** `RegistrationDraftView` (university-registration-draft.helper.ts): read, save, discard. */
export class UniversityTertiaryRegistrationDraftView {
  @ApiProperty({
    type: String,
    enum: ['saved', 'replayed', 'discarded', 'none'],
  })
  status!: string;
  @ApiProperty({ type: UniversityTertiaryDraftView, nullable: true })
  draft!: UniversityTertiaryDraftView | null;
  @ApiProperty({
    type: 'array',
    items: {
      type: 'array',
      items: { type: 'string' },
      minItems: 2,
      maxItems: 2,
    },
    description: 'Advisory overlaps as pairs of offering ids',
  })
  advisory_conflicts!: Array<[string, string]>;
  @ApiProperty({ type: [String] }) timetable_unknown!: string[];
  @ApiProperty({ type: UniversityTertiaryDraftLoadView })
  load!: UniversityTertiaryDraftLoadView;
  @ApiProperty({ type: Boolean, enum: [false] }) reserves_capacity!: boolean;
}

/** `SectionAllocationResult` (university-section-allocation.service.ts). */
export class UniversityTertiarySectionAllocationView {
  @ApiProperty({ type: String, enum: ['allocated', 'replayed'] })
  status!: string;
  @ApiProperty({ type: String }) allocation_id!: string;
  @ApiProperty({ type: String }) offering_id!: string;
  @ApiProperty({ type: String }) student_id!: string;
  @ApiProperty({ type: String }) section_id!: string;
  @ApiProperty({ type: 'integer' }) policy_version!: number;
}

/** `WaitlistJoinResult` (university-waitlist-join.service.ts). */
export class UniversityTertiaryWaitlistJoinView {
  @ApiProperty({ type: String, enum: ['joined', 'replayed'] }) status!: string;
  @ApiProperty({ type: String }) offering_id!: string;
  @ApiProperty({ type: String }) student_id!: string;
  @ApiProperty({ type: 'integer' }) rank!: number;
}

/** `WaitlistOfferResult` (university-waitlist-offer.service.ts). */
export class UniversityTertiaryWaitlistOfferView {
  @ApiProperty({
    type: String,
    enum: ['offered', 'notification_pending', 'replayed', 'none'],
  })
  status!: string;
  @ApiProperty({ type: String }) offering_id!: string;
  @ApiProperty({ type: String }) release_id!: string;
  @ApiProperty({
    type: String,
    required: false,
    description: 'Absent when no position received the seat',
  })
  student_id?: string;
  @ApiProperty({ type: String, format: 'date-time', required: false })
  expires_at?: string;
  @ApiProperty({ type: 'integer' }) remaining_positions!: number;
  @ApiProperty({ type: Boolean, enum: [false] }) enrolled!: boolean;
}

const COVERAGE = ['covered', 'refused_mapping_missing', 'not_claimed'];

/** `coverage`: one outcome per registration coverage family. */
export class UniversityRegistrationCoverageFamiliesView {
  @ApiProperty({ type: String, enum: COVERAGE }) registration!: string;
  @ApiProperty({ type: String, enum: COVERAGE }) timetable!: string;
  @ApiProperty({ type: String, enum: COVERAGE }) attendance!: string;
  @ApiProperty({ type: String, enum: COVERAGE }) progression!: string;
  @ApiProperty({ type: String, enum: COVERAGE }) examination!: string;
}

/** `RegistrationCoverageResult` (classifyRegistrationCoverage). */
export class UniversityRegistrationCoverageView {
  @ApiProperty({ type: Boolean }) registrationApproved!: boolean;
  @ApiProperty({
    type: String,
    enum: REGISTRATION_COVERAGE_FAMILIES,
    isArray: true,
  })
  activatedFamilies!: string[];
  @ApiProperty({ type: UniversityRegistrationCoverageFamiliesView })
  coverage!: UniversityRegistrationCoverageFamiliesView;
  @ApiProperty({
    type: [String],
    maxItems: 0,
    description: 'Always empty: the classification emits no effect',
  })
  effects!: string[];
}
