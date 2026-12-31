import { ApiProperty } from '@nestjs/swagger';
import { TVET_AWARD_DECISIONS } from '../competency/tvet-competency-award';
import { TVET_DURATION_UNITS } from '../competency/tvet-competency-hours';
import { TVET_COMPETENCY_STATES } from '../competency/tvet-competency-states';

/**
 * 2xx bodies of the feature-91 competency routes (INV-CONTRACT-023). The
 * write routes return the Prisma `select` of their row (the `*_SELECT`
 * constants) without `request_digest`; jsonb columns carry what the service
 * wrote. Each class names its source; the controllers'
 * `*.response-shape.spec.ts` prove the property sets.
 */

/** `policy_snapshot` jsonb: `evaluateTvetAttemptOpening(...).snapshot`. */
export class TvetCompetencyAttemptPolicySnapshotView {
  @ApiProperty({ type: 'integer', nullable: true })
  maxAttempts!: number | null;
  @ApiProperty({ type: 'integer', nullable: true }) windowDays!: number | null;
  @ApiProperty({ type: 'integer', nullable: true })
  minIntervalDays!: number | null;
  @ApiProperty({ type: Boolean }) costRequired!: boolean;
  @ApiProperty({ type: [String] }) safetyPreconditions!: string[];
  @ApiProperty({ type: String, nullable: true }) appealRoute!: string | null;
  @ApiProperty({ type: String, nullable: true })
  remedialSupport!: string | null;
  @ApiProperty({ type: String, nullable: true })
  costSettlementRef!: string | null;
  @ApiProperty({ type: [String] }) safetyConfirmed!: string[];
}

/** `TVET_OUTCOME_SELECT` without the digest: one immutable component outcome. */
export class TvetCompetencyComponentOutcomeView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) attempt_id!: string;
  @ApiProperty({ type: String }) component_key!: string;
  @ApiProperty({ type: String }) value!: string;
  @ApiProperty({ type: String, format: 'uuid' }) assessor_staff_id!: string;
  @ApiProperty({ type: String }) evidence_form!: string;
  @ApiProperty({ type: [String] }) evidence_refs!: string[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  accommodation_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid' }) rule_version_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) unit_version_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) recorded_at!: string;
}

/** `TVET_ATTEMPT_SELECT` without the digest, plus the attempt's outcomes. */
export class TvetCompetencyAttemptView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) student_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) unit_version_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) rule_version_id!: string;
  @ApiProperty({ type: 'integer' }) attempt_no!: number;
  @ApiProperty({ type: TvetCompetencyAttemptPolicySnapshotView })
  policy_snapshot!: TvetCompetencyAttemptPolicySnapshotView;
  @ApiProperty({ type: String, nullable: true })
  support_offered!: string | null;
  @ApiProperty({ type: String }) appeal_state!: string;
  @ApiProperty({ type: String, format: 'uuid' }) opened_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) opened_at!: string;
  @ApiProperty({
    type: [TvetCompetencyComponentOutcomeView],
    description: 'Empty on the first write; a replay returns the outcomes',
  })
  outcomes!: TvetCompetencyComponentOutcomeView[];
}

/** The accommodation `select` of `approveAccommodation` without the digest. */
export class TvetCompetencyAccommodationView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) student_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) unit_version_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) rule_version_id!: string;
  @ApiProperty({ type: String }) accommodation_key!: string;
  @ApiProperty({ type: String, format: 'uuid' }) approved_by!: string;
  @ApiProperty({ type: String }) approval_reference!: string;
  @ApiProperty({ type: Boolean }) withdrawn!: boolean;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

export class TvetCompetencyAccommodationPageView {
  @ApiProperty({ type: [TvetCompetencyAccommodationView], maxItems: 100 })
  data!: TvetCompetencyAccommodationView[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: 'integer' }) limit!: number;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}

/** `TVET_AWARD_DECISION_SELECT` without the digest. */
export class TvetCompetencyAwardDecisionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) student_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) program_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) rule_version_id!: string;
  @ApiProperty({ type: String, enum: TVET_AWARD_DECISIONS }) decision!: string;
  @ApiProperty({ type: [String], description: 'Evidence outcome ids' })
  evidence_set!: string[];
  @ApiProperty({ type: String }) reason!: string;
  @ApiProperty({ type: String, format: 'uuid' }) decided_by!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `evaluateTvetAwardEligibility`: `no_rule` carries the result only. */
export class TvetCompetencyEligibilityView {
  @ApiProperty({ type: String, enum: ['no_rule', 'eligible', 'not_eligible'] })
  result!: string;
  @ApiProperty({ type: String, format: 'uuid', required: false })
  ruleVersionId?: string;
  @ApiProperty({ type: [String], required: false })
  requiredUnitKeys?: string[];
  @ApiProperty({ type: [String], required: false }) unmetUnitKeys?: string[];
  @ApiProperty({ type: [String], required: false })
  evidenceOutcomeIds?: string[];
}

/** `summarizeTvetProgress(...).counts`: one integer per report bucket. */
export class TvetCompetencyProgressCountsView {
  @ApiProperty({ type: 'integer' }) competent!: number;
  @ApiProperty({ type: 'integer' }) notYetCompetent!: number;
  @ApiProperty({ type: 'integer' }) unassessed!: number;
  @ApiProperty({ type: 'integer' }) missing!: number;
  @ApiProperty({ type: 'integer' }) pending!: number;
  @ApiProperty({ type: 'integer' }) conflicted!: number;
  @ApiProperty({ type: 'integer' }) invalidated!: number;
}

export class TvetCompetencyUnitDerivationView {
  @ApiProperty({ type: String, format: 'uuid' }) ruleVersionId!: string;
  @ApiProperty({ type: [String] }) componentOutcomeIds!: string[];
}

/** One unit row of `TvetCompetencyProgressService.progress`. */
export class TvetCompetencyProgressUnitView {
  @ApiProperty({ type: String }) unitKey!: string;
  @ApiProperty({ type: String, format: 'uuid' }) unitVersionId!: string;
  @ApiProperty({ type: String, enum: TVET_COMPETENCY_STATES }) state!: string;
  @ApiProperty({ type: String, nullable: true }) result!: string | null;
  @ApiProperty({ type: Boolean }) competent!: boolean;
  @ApiProperty({ type: TvetCompetencyUnitDerivationView })
  derivation!: TvetCompetencyUnitDerivationView;
}

/** `TvetCompetencyProgressService.progress`: summary, snapshot and one page of units. */
export class TvetCompetencyProgressView {
  @ApiProperty({ type: 'integer' }) denominator!: number;
  @ApiProperty({ type: [String] }) ruleVersionIds!: string[];
  @ApiProperty({ type: TvetCompetencyProgressCountsView })
  counts!: TvetCompetencyProgressCountsView;
  @ApiProperty({ type: Number, nullable: true }) percentage!: number | null;
  @ApiProperty({ type: String }) formula!: string;
  @ApiProperty({
    type: String,
    enum: ['no_competencies_defined'],
    nullable: true,
  })
  emptyReason!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) snapshotAt!: string;
  @ApiProperty({ type: [TvetCompetencyProgressUnitView] })
  units!: TvetCompetencyProgressUnitView[];
  @ApiProperty({ type: 'integer' }) page!: number;
  @ApiProperty({ type: 'integer' }) limit!: number;
  @ApiProperty({ type: 'integer' }) total!: number;
}

/**
 * `createProgrammeReference`: the reference `select` without
 * `request_digest`, on the first write and on a replay.
 */
export class TvetCompetencyProgrammeReferenceView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) program_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) unit_version_id!: string;
  @ApiProperty({ type: String }) unit_key!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `required_evidence` jsonb entry (`TvetUnitRequiredEvidence`). */
export class TvetCompetencyRequiredEvidenceView {
  @ApiProperty({ type: String }) componentKey!: string;
  @ApiProperty({ type: [String] }) evidenceForms!: string[];
}

/** `hours` jsonb entry (`TvetDurationRequirement`). */
export class TvetCompetencyDurationView {
  @ApiProperty({ type: String }) componentKey!: string;
  @ApiProperty({ type: Number }) required!: number;
  @ApiProperty({ type: String, enum: TVET_DURATION_UNITS }) unit!: string;
  @ApiProperty({ type: String, format: 'uuid' }) sourceRuleVersionId!: string;
}

export class TvetCompetencyUnitProvenanceView {
  @ApiProperty({ type: String }) source!: string;
  @ApiProperty({ type: String }) reference!: string;
}

/** `toTvetUnitVersionView`: `TVET_UNIT_VERSION_SELECT` without the digest, derived state. */
export class TvetCompetencyUnitVersionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String }) unit_key!: string;
  @ApiProperty({ type: 'integer' }) version_no!: number;
  @ApiProperty({ type: String, enum: ['draft', 'superseded'] }) state!: string;
  @ApiProperty({ type: [String] }) learning_outcomes!: string[];
  @ApiProperty({ type: [TvetCompetencyRequiredEvidenceView] })
  required_evidence!: TvetCompetencyRequiredEvidenceView[];
  @ApiProperty({ type: [String] }) components!: string[];
  @ApiProperty({ type: [TvetCompetencyDurationView], nullable: true })
  hours!: TvetCompetencyDurationView[] | null;
  @ApiProperty({ type: TvetCompetencyUnitProvenanceView })
  provenance!: TvetCompetencyUnitProvenanceView;
  @ApiProperty({ type: String, format: 'uuid' }) rule_version_id!: string;
  @ApiProperty({ type: 'integer', nullable: true })
  base_version!: number | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `TvetCompetencyUnitsService.listVersions`: one offset page. */
export class TvetCompetencyUnitVersionPageView {
  @ApiProperty({ type: [TvetCompetencyUnitVersionView] })
  data!: TvetCompetencyUnitVersionView[];
  @ApiProperty({ type: 'integer' }) page!: number;
  @ApiProperty({ type: 'integer' }) limit!: number;
  @ApiProperty({ type: 'integer' }) total!: number;
}
