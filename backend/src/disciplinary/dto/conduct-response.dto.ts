import { ApiProperty } from '@nestjs/swagger';
import { CONDUCT_PARTITIONS } from '../conduct/conduct-disclosure.policy';

/**
 * Response shapes of the feature-60 conduct due-process routes
 * (INV-CONTRACT-023). Each class mirrors the exact object its service returns
 * (the mapper is named on each class); the per-controller
 * `*.response-shape.spec.ts` proves the property sets match.
 */

const APPEAL_OUTCOMES = ['upheld', 'overturned'];
const MEASURE_STATUSES = ['active', 'review_overdue', 'expired'];

/**
 * `{ id, replayed }` command receipt: allegation decision, appeal filing,
 * conflict check and investigator assignment (first write and replay alike).
 */
export class ConductCommandReceiptView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

/** `ConductAppealDecisionService.decide`. */
export class ConductAppealDecisionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) appeal_id!: string;
  @ApiProperty({ type: String, enum: APPEAL_OUTCOMES }) outcome!: string;
}

/** `ConductAppealDecisionService.projection` (`projectAfterAppeal`). */
export class ConductAppealProjectionView {
  @ApiProperty({ type: String, format: 'uuid' }) appeal_id!: string;
  @ApiProperty({ type: Boolean }) decided!: boolean;
  @ApiProperty({ type: String, enum: ['substantiated', 'overturned'] })
  findingStatus!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  correctedByAppealId!: string | null;
  @ApiProperty({
    type: [String],
    description: 'Earlier decisions stay in the lawful history',
  })
  historyDecisionIds!: string[];
}

/** `toView` (conduct-policy-version.service.ts). */
export class ConductPolicyVersionResponseView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String }) jurisdiction!: string;
  @ApiProperty({ type: String, format: 'date-time' }) effective_from!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  effective_until!: string | null;
  @ApiProperty({ type: 'integer', nullable: true })
  appeal_window_days!: number | null;
  @ApiProperty({ type: String, nullable: true }) proof_standard!: string | null;
  @ApiProperty({ type: 'integer', nullable: true })
  aggregate_min_cell_size!: number | null;
  @ApiProperty({ type: [String] }) allowed_outcome_types!: string[];
}

/** `present` (conduct-case-fact.service.ts). */
export class ConductCaseFactRecordView {
  @ApiProperty({ type: String, format: 'uuid' }) fact_id!: string;
  @ApiProperty({ type: String }) fact_kind!: string;
  @ApiProperty({ type: 'integer' }) fact_version!: number;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

/** The fact `select` of `ConductCaseFactService.listFacts`. */
export class ConductCaseFactView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) fact_kind!: string;
  @ApiProperty({ type: 'integer' }) fact_version!: number;
  @ApiProperty({ type: String }) reason_code!: string;
  @ApiProperty({ type: String, format: 'uuid' }) authority_actor!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `toCustodyView` (conduct-evidence-custody.helper.ts). */
export class ConductCustodyEventResponseView {
  @ApiProperty({ type: 'integer' }) seq!: number;
  @ApiProperty({ type: String }) kind!: string;
  @ApiProperty({ type: String }) object_digest!: string;
  @ApiProperty({ type: String, format: 'uuid' }) custodian_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `ConductEvidenceChainService.appendCustody`. */
export class ConductCustodyAppendView extends ConductCustodyEventResponseView {
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

/** `ConductEvidenceChainService.readCustody`. */
export class ConductCustodyReadResponseView {
  @ApiProperty({ type: String, format: 'uuid' }) evidence_id!: string;
  @ApiProperty({ type: Boolean }) chain_ok!: boolean;
  @ApiProperty({ type: 'integer', nullable: true })
  broken_at!: number | null;
  @ApiProperty({ type: [ConductCustodyEventResponseView] })
  events!: ConductCustodyEventResponseView[];
}

/** `ConductEvidenceCustodyService.register`. */
export class ConductEvidenceRegisteredView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) reference_type!: string;
  @ApiProperty({ type: String }) object_digest!: string;
  @ApiProperty({ type: [ConductCustodyEventResponseView] })
  custody!: ConductCustodyEventResponseView[];
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

/** `ConductEvidenceDisclosureService.disclose`. */
export class ConductEvidenceDisclosureView {
  @ApiProperty({ type: String, format: 'uuid' }) evidence_id!: string;
  @ApiProperty({ type: String }) object_digest!: string;
}

/** `present` (conduct-hearing-receipt.service.ts). */
export class ConductHearingReceiptView {
  @ApiProperty({ type: String, format: 'uuid' }) receipt_id!: string;
  @ApiProperty({ type: String }) receipt_kind!: string;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

/** `present` (conduct-intake.service.ts); never echoes the narrative. */
export class ConductAllegationIntakeView {
  @ApiProperty({ type: String, format: 'uuid' }) allegation_id!: string;
  @ApiProperty({ type: String }) learner_status!: string;
  @ApiProperty({ type: String }) triage_status!: string;
  @ApiProperty({ type: Boolean }) manual_response_required!: boolean;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

/**
 * `projectConductForReader`: the allegation id and learner status always;
 * every other key only with its partition grant (absent, not null, otherwise).
 */
export class ConductAllegationPartitionView {
  @ApiProperty({ type: String, format: 'uuid' }) allegationId!: string;
  @ApiProperty({ type: String }) learnerStatus!: string;
  @ApiProperty({ type: String, required: false }) narrative?: string;
  @ApiProperty({ type: String, format: 'uuid', required: false })
  reporterUserId?: string;
  @ApiProperty({ type: [String], required: false }) witnessNames?: string[];
  @ApiProperty({ type: [String], required: false }) evidenceIds?: string[];
  @ApiProperty({ type: String, nullable: true, required: false })
  safeguardingNote?: string | null;
  @ApiProperty({ type: String, nullable: true, required: false })
  outcomeSummary?: string | null;
  @ApiProperty({ type: String, nullable: true, required: false })
  appealSummary?: string | null;
}

/** `ConductAllegationReadService.readAllegation`. */
export class ConductAllegationReadView {
  @ApiProperty({ type: ConductAllegationPartitionView })
  view!: ConductAllegationPartitionView;
  @ApiProperty({ type: String, enum: [...CONDUCT_PARTITIONS], isArray: true })
  granted_partitions!: string[];
  @ApiProperty({ type: String, enum: [...CONDUCT_PARTITIONS], isArray: true })
  denied_partitions!: string[];
}

/** Shared columns of `toMeasureView` (conduct-protective-measure-view.helper.ts). */
class ConductProtectiveMeasureCoreView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) action!: string;
  @ApiProperty({ type: String, format: 'uuid' }) safety_authority_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) review_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) expires_at!: string;
}

/** `ConductProtectiveMeasureService.record`: `toMeasureView` plus replay. */
export class ConductProtectiveMeasureRecordView extends ConductProtectiveMeasureCoreView {
  @ApiProperty({ type: String, enum: MEASURE_STATUSES }) status!: string;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

/** `toReviewedMeasureView`: list and escalation items after review. */
export class ConductProtectiveMeasureReviewedView extends ConductProtectiveMeasureCoreView {
  @ApiProperty({ type: String, enum: [...MEASURE_STATUSES, 'ended'] })
  status!: string;
  @ApiProperty({
    type: String,
    enum: ['continue', 'extend', 'end'],
    nullable: true,
    description: 'Decision of the latest independent review, if any',
  })
  last_review_decision!: string | null;
}

/** `ConductRestorationService.record`. */
export class ConductRestorationRecordView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) appeal_id!: string;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

/** The appeal decision inside the restoration status. */
export class ConductRestorationDecisionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, enum: APPEAL_OUTCOMES }) outcome!: string;
  @ApiProperty({ type: String, format: 'date-time' }) decided_at!: string;
}

/** The recorded restoration inside the restoration status. */
export class ConductRestorationRecordedView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) recorded_at!: string;
}

/** `ConductRestorationService.status`. */
export class ConductRestorationStatusView {
  @ApiProperty({ type: String, format: 'uuid' }) appeal_id!: string;
  @ApiProperty({ type: ConductRestorationDecisionView, nullable: true })
  decision!: ConductRestorationDecisionView | null;
  @ApiProperty({ type: ConductRestorationRecordedView, nullable: true })
  restoration!: ConductRestorationRecordedView | null;
  @ApiProperty({ type: Boolean }) restoration_pending!: boolean;
}

/** `ConductLegalHoldService.place`. */
export class ConductLegalHoldView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) evidence_id!: string;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

/** `evaluateDecisionSupportBias`: the source screen run on a proposal's inputs. */
export class ConductDecisionSupportBiasEvaluationView {
  @ApiProperty({ type: String, enum: ['protected_source_screen'] })
  method!: string;
  @ApiProperty({ type: [String] }) screenedSources!: string[];
  @ApiProperty({
    type: [String],
    description: 'Protected or proxy attribute categories refused as sources',
  })
  excludedCategories!: string[];
  @ApiProperty({
    type: Boolean,
    description: 'Always true on a built proposal',
  })
  passed!: boolean;
}

/** `ConductDecisionSupportService.propose` (`buildDecisionSupportProposal`): nothing is persisted. */
export class ConductDecisionSupportProposalView {
  @ApiProperty({ type: String, enum: ['decision_support'] }) kind!: string;
  @ApiProperty({ type: Boolean, description: 'Always false' })
  decides!: boolean;
  @ApiProperty({ type: Boolean, description: 'Always false' })
  automatic!: boolean;
  @ApiProperty({ type: String }) explanation!: string;
  @ApiProperty({ type: [String] }) sourceFields!: string[];
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'No model recommendation is supplied on this route (null)',
  })
  recommendedEffect!: string | null;
  @ApiProperty({ type: String, enum: ['entitled_reviewers'] })
  visibleTo!: string;
  @ApiProperty({ type: ConductDecisionSupportBiasEvaluationView })
  biasEvaluation!: ConductDecisionSupportBiasEvaluationView;
}

/** One `suppressSmallCells` cell; a suppressed count is null. */
export class ConductAggregateCellView {
  @ApiProperty({ type: String }) label!: string;
  @ApiProperty({ type: 'integer', nullable: true }) count!: number | null;
}

/** `ConductAggregateService.learnerStatusCells`. */
export class ConductLearnerStatusAggregateView {
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: [ConductAggregateCellView] })
  cells!: ConductAggregateCellView[];
}
