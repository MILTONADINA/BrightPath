/**
 * BPB-ALUMNI-OUTCOMES-INTERNATIONAL D2 - nonactivating policy-input helper.
 *
 * Assembles the policy inputs a reviewer (or a release profile) needs for the
 * eight feature-49 rows (BP-BLUEPRINT-0726..0733) by DELEGATING to the
 * primitives in backend/src/alumni-outcomes/. It duplicates no rule: every
 * verdict below is the primitive's verdict, reshaped into one input record.
 *
 * Nonactivating: nothing here enables a metric, report, chapter, wire,
 * regulator submission, release claim or journey. Every input carries
 * `activates: false`, and `activation_allowed` is true only when the
 * primitive allows it AND the row's register cells (FR-016) are discharged,
 * which none are today (BP_GLOBAL_AC_001..012 = PENDING).
 *
 * No Prisma, Nest DI or clock (callers pass `now`). Inputs never carry a
 * person identifier; only codes, counts, reason lists and digests.
 *
 * Spec: features/feature-49-alumni-outcomes-international.md (FR-001..FR-017).
 */
import { DomainException } from './errors/domain.exception';
import {
  collectionAllowed,
  completenessLabel,
  METRIC_DEFINITION_ELEMENTS,
  missingDefinitionElements,
  MetricCompleteness,
  MetricDefinitionElement,
  MetricDefinitionInput,
  PLATFORM_MIN_COHORT,
} from '../alumni-outcomes/alumni-metric-definition.helper';
import {
  buildEmploymentReport,
  EmploymentObservation,
  EmploymentReport,
  FrozenCohort,
} from '../alumni-outcomes/alumni-employment-report.helper';
import {
  assertPrecisionAllowed,
  chapterImplementationClaim,
  GeographyLevel,
  GeographyProjection,
  projectGeography,
  ProjectionRow,
} from '../alumni-outcomes/alumni-geography.helper';
import {
  AlumniReleaseClaim,
  effectAuthorized,
  evaluateCompletionClaim,
  evaluateReleaseClaim,
  CompletionEvidence,
  JourneyEvidence,
  JourneyMode,
  selectJourneyMode,
} from '../alumni-outcomes/alumni-journey-claims.helper';
import {
  evaluateWirePrerequisites,
  reconciliationOpen,
  WireAttemptState,
  WireDenialReason,
  WirePrerequisiteRow,
  WireRequest,
  WIRE_SETTLEMENT_ENABLED,
} from '../alumni-outcomes/alumni-wire-prerequisite.helper';
import {
  APPROVED_REGULATOR_SCHEMAS,
  assertRegulatorSubmissionValid,
  RegulatorSchema,
  RegulatorSubmissionInput,
} from '../alumni-outcomes/alumni-regulator-schema.helper';
import {
  MarketingClaimInput,
  marketingClaimRejections,
  MarketingClaimRejection,
} from '../alumni-outcomes/alumni-marketing-claim.helper';
import {
  ALUMNI_RECOVERY_MATRIX,
  JourneyMatrix,
  matrixGaps,
  RecoveryCase,
} from '../alumni-outcomes/alumni-recovery-matrix';
import {
  AlumniOutcomesRowId,
  GlobalAcColumn,
  rowActivationBlockers,
} from '../alumni-outcomes/alumni-outcomes-register';

interface PolicyInputBase {
  row: AlumniOutcomesRowId;
  /** This helper never activates anything. */
  activates: false;
  /** Register columns still blocking the row (FR-016). */
  register_blockers: GlobalAcColumn[];
}

function base(row: AlumniOutcomesRowId): PolicyInputBase {
  return {
    row,
    activates: false,
    register_blockers: rowActivationBlockers(row),
  };
}

/** Error code and details of a DomainException, or null when none was thrown. */
function refusalOf(run: () => void): { code: string; details: unknown } | null {
  try {
    run();
    return null;
  } catch (error) {
    if (error instanceof DomainException) {
      return { code: error.code, details: error.details ?? null };
    }
    throw error;
  }
}

// ---------------------------------------------------------------- 0726 / FR-001..002

export interface MetricDefinitionPolicyInput extends PolicyInputBase {
  required_elements: readonly MetricDefinitionElement[];
  missing_elements: MetricDefinitionElement[];
  platform_min_cohort: number;
  collection_allowed: boolean;
  completeness: MetricCompleteness;
  activation_allowed: boolean;
}

export function metricDefinitionPolicyInput(
  definition: MetricDefinitionInput | null,
  options: {
    state?: 'ACTIVE' | 'WITHDRAWN';
    kill_switch_engaged?: boolean;
  } = {},
): MetricDefinitionPolicyInput {
  const view = definition
    ? {
        ...definition,
        state: options.state ?? 'ACTIVE',
        kill_switch_engaged: options.kill_switch_engaged ?? false,
      }
    : null;
  const missing = definition
    ? missingDefinitionElements(definition)
    : [...METRIC_DEFINITION_ELEMENTS];
  const allowed = collectionAllowed(view);
  const b = base('BP-BLUEPRINT-0726-001');
  return {
    ...b,
    required_elements: METRIC_DEFINITION_ELEMENTS,
    missing_elements: missing,
    platform_min_cohort: PLATFORM_MIN_COHORT,
    collection_allowed: allowed,
    // Without a value the label can never be COMPLETE (never a zero either).
    completeness: completenessLabel(view, null),
    activation_allowed: allowed && b.register_blockers.length === 0,
  };
}

// ---------------------------------------------------------------- 0727 / FR-003..004

export interface OutcomeCohortPolicyInput extends PolicyInputBase {
  bound: {
    period: boolean;
    provenance: boolean;
    selection_bias_note: boolean;
  };
  refusal: { code: string; details: unknown } | null;
  report: EmploymentReport | null;
  nonresponse_is_unemployment: false;
  activation_allowed: boolean;
}

export function outcomeCohortPolicyInput(
  cohort: FrozenCohort,
  observation: EmploymentObservation,
  options: {
    claimCompletePopulation?: boolean;
    threshold?: number | null;
  } = {},
): OutcomeCohortPolicyInput {
  let report: EmploymentReport | null = null;
  const refusal = refusalOf(() => {
    report = buildEmploymentReport(cohort, observation, options);
  });
  const bound = {
    period:
      cohort.period_start instanceof Date &&
      cohort.period_end instanceof Date &&
      cohort.period_start.getTime() <= cohort.period_end.getTime(),
    provenance: cohort.provenance_ref.trim().length > 0,
    selection_bias_note: cohort.selection_bias_note.trim().length > 0,
  };
  const b = base('BP-BLUEPRINT-0727-001');
  return {
    ...b,
    bound,
    refusal,
    report,
    nonresponse_is_unemployment: false,
    activation_allowed:
      refusal === null &&
      bound.period &&
      bound.provenance &&
      bound.selection_bias_note &&
      b.register_blockers.length === 0,
  };
}

// ---------------------------------------------------------------- 0728 / FR-005..006

export interface GeographyPolicyInput extends PolicyInputBase {
  requested_level: GeographyLevel;
  refusal: { code: string; details: unknown } | null;
  projection: GeographyProjection | null;
  chapter_members_inferred: 0;
  chapter_implementation: 'NOT_ACTIVE' | 'APPROVED_NO_IMPLEMENTATION_CLAIM';
  activation_allowed: false;
}

export function geographyPolicyInput(
  requested: GeographyLevel,
  consentedMax: GeographyLevel | null,
  rows: readonly ProjectionRow[],
  chapter: { state: string; approval_ref: string | null } = {
    state: 'PENDING_APPROVAL',
    approval_ref: null,
  },
  threshold?: number | null,
): GeographyPolicyInput {
  const refusal = refusalOf(() =>
    assertPrecisionAllowed(requested, consentedMax),
  );
  return {
    ...base('BP-BLUEPRINT-0728-001'),
    requested_level: requested,
    refusal,
    projection: refusal
      ? null
      : projectGeography(requested, null, rows, threshold),
    // A projection never writes a chapter member (FR-006).
    chapter_members_inferred: 0,
    chapter_implementation: chapterImplementationClaim(chapter),
    activation_allowed: false,
  };
}

// ---------------------------------------------------------------- 0729 / FR-007

export interface ReleaseClaimPolicyInput extends PolicyInputBase {
  claim: AlumniReleaseClaim;
  supported: boolean;
  reasons: string[];
  activation_allowed: boolean;
}

export function releaseClaimPolicyInput(
  claim: AlumniReleaseClaim,
  evidence: readonly JourneyEvidence[],
  basis: readonly string[] = [],
): ReleaseClaimPolicyInput {
  const decision = evaluateReleaseClaim(claim, evidence, basis);
  const b = base('BP-BLUEPRINT-0729-001');
  return {
    ...b,
    claim,
    supported: decision.supported,
    reasons: decision.reasons,
    activation_allowed: decision.supported && b.register_blockers.length === 0,
  };
}

// ---------------------------------------------------------------- 0730 / FR-008..009

export interface WirePolicyInput extends PolicyInputBase {
  settlement_enabled: boolean;
  denial_reasons: WireDenialReason[];
  new_effect_allowed: boolean;
  /** Reconciliation of a possible prior effect is never closed by a denial. */
  prior_reconciliation_open: boolean;
  activation_allowed: false;
}

export function wirePolicyInput(
  request: WireRequest,
  prerequisite: WirePrerequisiteRow | null,
  now: Date,
  priorAttemptState: WireAttemptState | null = null,
): WirePolicyInput {
  const reasons = evaluateWirePrerequisites(request, prerequisite, now);
  return {
    ...base('BP-BLUEPRINT-0730-001'),
    settlement_enabled: WIRE_SETTLEMENT_ENABLED,
    denial_reasons: reasons,
    new_effect_allowed: reasons.length === 0,
    prior_reconciliation_open:
      priorAttemptState !== null && reconciliationOpen(priorAttemptState),
    activation_allowed: false,
  };
}

// ---------------------------------------------------------------- 0731 / FR-010..011

export interface RegulatorPolicyInput extends PolicyInputBase {
  approved_schemas: number;
  refusal: { code: string; details: unknown } | null;
  marketing_rejections: MarketingClaimRejection[] | null;
  activation_allowed: boolean;
}

export function regulatorPolicyInput(
  submission: RegulatorSubmissionInput,
  registry: readonly RegulatorSchema[] = APPROVED_REGULATOR_SCHEMAS,
  marketingClaim: MarketingClaimInput | null = null,
): RegulatorPolicyInput {
  const refusal = refusalOf(() =>
    assertRegulatorSubmissionValid(submission, registry),
  );
  const b = base('BP-BLUEPRINT-0731-001');
  return {
    ...b,
    approved_schemas: registry.length,
    refusal,
    marketing_rejections: marketingClaim
      ? marketingClaimRejections(marketingClaim)
      : null,
    activation_allowed: refusal === null && b.register_blockers.length === 0,
  };
}

// ---------------------------------------------------------------- 0732 / FR-012

export interface CompletionPolicyInput extends PolicyInputBase {
  status: 'SUPPORTED' | 'UNSUPPORTED';
  missing: string[];
  activation_allowed: boolean;
}

export function completionPolicyInput(
  evidence: CompletionEvidence,
): CompletionPolicyInput {
  const result = evaluateCompletionClaim(evidence);
  const b = base('BP-BLUEPRINT-0732-001');
  return {
    ...b,
    status: result.status,
    missing: result.missing,
    activation_allowed:
      result.status === 'SUPPORTED' && b.register_blockers.length === 0,
  };
}

// ---------------------------------------------------------------- 0733 / FR-013..016

export interface JourneyRecoveryPolicyInput extends PolicyInputBase {
  journey: string;
  declared_mode: JourneyMode;
  effective_mode: JourneyMode;
  recovery_gaps: RecoveryCase[];
  /** Cache possession is never authority (FR-013). */
  cached_effect_authorized: boolean;
  activation_allowed: boolean;
}

export function journeyRecoveryPolicyInput(
  evidence: JourneyEvidence,
  matrix: Readonly<Record<string, JourneyMatrix>> = ALUMNI_RECOVERY_MATRIX,
): JourneyRecoveryPolicyInput {
  const gaps = matrixGaps(evidence.journey, matrix);
  const b = base('BP-BLUEPRINT-0733-001');
  return {
    ...b,
    journey: evidence.journey,
    declared_mode: evidence.mode,
    effective_mode: selectJourneyMode(evidence),
    recovery_gaps: gaps,
    cached_effect_authorized: effectAuthorized({
      effect: 'CONTRIBUTION',
      operation: evidence.journey,
      serverAuthorityCurrent: false,
      holdsCachedProjection: true,
    }),
    activation_allowed:
      gaps.length === 0 &&
      !!evidence.admitted_in_profile &&
      b.register_blockers.length === 0,
  };
}
