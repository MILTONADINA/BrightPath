/**
 * BPB-LMS-OFFLINE-EXPERIENCE D2 - measurement, accessibility, claim and
 * boundary-case verdicts (FR-003, FR-006, FR-009, FR-010). Pure: no I/O.
 *
 * No numeric threshold is invented here: thresholds are a versioned profile
 * value frozen from measurement (OWNER-UX-001). The only numbers below are the
 * cohort ceilings the spec states (at most 3 GB RAM; Slow 4G or worse) and
 * the 48 px touch-target floor of UX_SPEC section 7.
 */
import type { LmsOfflineCohort } from './graph-lms-offline-experience-policy-helper';

// ---------------------------------------------------------------- FR-003

export interface MeasurementEvidenceFacts {
  readonly journey: string;
  readonly artifactHash: string;
  readonly deviceModel: string;
  readonly deviceRamMb: number;
  readonly networkProfile: string;
  readonly downlinkKbps: number;
  readonly rttMs: number;
  readonly bytes: number | null;
  readonly latencyMs: number | null;
  readonly memoryMb: number | null;
  readonly batteryPct: number | null;
  readonly accessibilityMode: boolean;
  readonly thresholdsVersion: string;
}

export interface JourneyThresholds {
  readonly version: string;
  readonly maxBytes: number;
  readonly maxLatencyMs: number;
  readonly maxMemoryMb: number;
  readonly maxBatteryPct: number;
  /** The journey's declared degradation and recovery path (text key). */
  readonly degradationRef: string;
}

export type MeasurementFailure =
  | 'cohort_undeclared'
  | 'thresholds_missing'
  | 'no_evidence'
  | 'wrong_artifact'
  | 'cohort_mismatch'
  | 'metric_missing'
  | 'accessibility_mode_missing'
  | 'thresholds_version_mismatch'
  | 'budget_breach';

export type MeasurementVerdict =
  | { readonly verified: true }
  | {
      readonly verified: false;
      readonly failures: readonly MeasurementFailure[];
      readonly degradationRef: string | null;
      /** Emit `measured_journey_budget_breach` when true (opaque ids only). */
      readonly breachSignal: boolean;
    };

/** True when the record was taken on the named cohort, not a high-end run. */
export function onNamedCohort(
  e: MeasurementEvidenceFacts,
  cohort: LmsOfflineCohort,
): boolean {
  return (
    e.deviceModel === cohort.deviceModel &&
    e.deviceRamMb <= cohort.maxDeviceRamMb &&
    e.networkProfile === cohort.networkProfile &&
    e.downlinkKbps <= cohort.maxDownlinkKbps &&
    e.rttMs >= cohort.minRttMs
  );
}

/**
 * A journey is verified only when the profile names its cohort and approved
 * thresholds, and a record for the exact artifact on that cohort carries every
 * metric (bytes, latency, memory, battery) with accessibility mode, within the
 * thresholds. High-end or fast-network evidence never substitutes.
 */
export function evaluateJourneyMeasurement(input: {
  readonly journey: string;
  readonly artifactHash: string;
  readonly cohort: LmsOfflineCohort | null;
  readonly thresholds: JourneyThresholds | null;
  readonly evidence: readonly MeasurementEvidenceFacts[];
}): MeasurementVerdict {
  const failures = new Set<MeasurementFailure>();
  const degradationRef = input.thresholds?.degradationRef ?? null;
  if (!input.cohort) failures.add('cohort_undeclared');
  if (!input.thresholds) failures.add('thresholds_missing');
  const forJourney = input.evidence.filter((e) => e.journey === input.journey);
  if (forJourney.length === 0) failures.add('no_evidence');
  const exact = forJourney.filter((e) => e.artifactHash === input.artifactHash);
  if (forJourney.length > 0 && exact.length === 0)
    failures.add('wrong_artifact');
  const cohort = input.cohort;
  const onCohort = cohort ? exact.filter((e) => onNamedCohort(e, cohort)) : [];
  if (cohort && exact.length > 0 && onCohort.length === 0)
    failures.add('cohort_mismatch');
  let breach = false;
  for (const e of onCohort) {
    if (
      [e.bytes, e.latencyMs, e.memoryMb, e.batteryPct].some((m) => m === null)
    )
      failures.add('metric_missing');
    if (!e.accessibilityMode) failures.add('accessibility_mode_missing');
    const t = input.thresholds;
    if (!t) continue;
    if (e.thresholdsVersion !== t.version)
      failures.add('thresholds_version_mismatch');
    if (
      (e.bytes ?? 0) > t.maxBytes ||
      (e.latencyMs ?? 0) > t.maxLatencyMs ||
      (e.memoryMb ?? 0) > t.maxMemoryMb ||
      (e.batteryPct ?? 0) > t.maxBatteryPct
    ) {
      breach = true;
      failures.add('budget_breach');
    }
  }
  if (onCohort.length > 0 && !onCohort.some((e) => e.accessibilityMode))
    failures.add('accessibility_mode_missing');
  return failures.size === 0
    ? { verified: true }
    : {
        verified: false,
        failures: [...failures],
        degradationRef,
        breachSignal: breach,
      };
}

// ---------------------------------------------------------------- FR-006

/** WCAG 2.2 AA checks each enabled LMS journey must pass (FR-006). */
export const LMS_ACCESSIBILITY_CHECKS = [
  'screen_reader',
  'keyboard',
  'switch_access',
  'reflow_200_percent_text',
  'captions_or_transcripts',
  'accessible_assessment_alternative',
  'timing_controls_reachable',
  'validation_controls_reachable',
  'recovery_controls_reachable',
] as const;
export type LmsAccessibilityCheck = (typeof LMS_ACCESSIBILITY_CHECKS)[number];

export type CheckResult = 'pass' | 'fail' | 'not_applicable';

export const LMS_MIN_TOUCH_TARGET_PX = 48;
export const LMS_WCAG_TOUCH_TARGET_FLOOR_PX = 24;

/**
 * Every check must pass; a check missing from the results fails (an
 * unreachable timing, validation or recovery control fails the journey).
 * Only captions/transcripts and the assessment alternative may be
 * not_applicable, and only when the journey has no media or no assessment.
 * Touch targets need 48 px, or 24 px with a recorded exception.
 */
export function accessibilityFailures(input: {
  readonly results: Partial<Record<LmsAccessibilityCheck, CheckResult>>;
  readonly hasMedia: boolean;
  readonly hasAssessment: boolean;
  readonly minTouchTargetPx: number | null;
  readonly touchTargetExceptionRef: string | null;
}): string[] {
  const failures: string[] = [];
  for (const check of LMS_ACCESSIBILITY_CHECKS) {
    const result = input.results[check];
    const mayBeNa =
      (check === 'captions_or_transcripts' && !input.hasMedia) ||
      (check === 'accessible_assessment_alternative' && !input.hasAssessment);
    if (result === 'pass' || (result === 'not_applicable' && mayBeNa)) continue;
    failures.push(check);
  }
  const px = input.minTouchTargetPx;
  const excepted =
    !!input.touchTargetExceptionRef &&
    px !== null &&
    px >= LMS_WCAG_TOUCH_TARGET_FLOOR_PX;
  if (px === null || (px < LMS_MIN_TOUCH_TARGET_PX && !excepted))
    failures.push('touch_targets');
  return failures;
}

// ---------------------------------------------------------------- FR-009

export type EvidenceKind =
  | 'conformance_test'
  | 'measurement'
  | 'accessibility'
  | 'boundary_matrix'
  | 'synthetic_render'
  | 'upload_success'
  | 'page_render'
  | 'provider_receipt';

/** Kinds that are never release evidence (FR-009, FR-010). */
export const NON_RELEASE_EVIDENCE: readonly EvidenceKind[] = [
  'synthetic_render',
  'upload_success',
  'page_render',
  'provider_receipt',
];

export interface RetainedEvidence {
  readonly kind: EvidenceKind;
  readonly operation: string;
  readonly retained: boolean;
}

export interface CapabilityClaim {
  readonly operation: string;
  readonly verified: boolean;
  readonly enabled: boolean;
  /** Never claimable from this gate: it needs a deployed observation window. */
  readonly productionReady: false;
  readonly blockers: readonly string[];
}

/**
 * Verified needs approved scope plus retained conformance evidence for that
 * exact operation; enabled additionally needs the profile to admit it and no
 * blocking register cell. Synthetic renders, uploads and provider receipts
 * count for nothing.
 */
export function evaluateCapabilityClaim(input: {
  readonly operation: string;
  readonly approvedInScope: boolean;
  readonly admittedByProfile: boolean;
  readonly evidence: readonly RetainedEvidence[];
  readonly registerBlockers: readonly string[];
}): CapabilityClaim {
  const blockers: string[] = [];
  if (!input.approvedInScope) blockers.push('scope_not_approved');
  const usable = input.evidence.filter(
    (e) =>
      e.retained &&
      e.operation === input.operation &&
      !NON_RELEASE_EVIDENCE.includes(e.kind),
  );
  if (!usable.some((e) => e.kind === 'conformance_test'))
    blockers.push('conformance_evidence_missing');
  const verified = blockers.length === 0;
  if (!input.admittedByProfile) blockers.push('profile_not_admitted');
  blockers.push(...input.registerBlockers.map((c) => `register_${c}_pending`));
  return {
    operation: input.operation,
    verified,
    enabled: verified && blockers.length === 0,
    productionReady: false,
    blockers,
  };
}

// ---------------------------------------------------------------- FR-010

export type BoundaryCategory =
  | 'anchor'
  | 'payload'
  | 'submission'
  | 'key'
  | 'scoring'
  | 'moderation'
  | 'provider'
  | 'offline_recovery';

export interface BoundaryCase {
  readonly id: string;
  readonly category: BoundaryCategory;
  readonly result: string;
  readonly signal: string;
  readonly containment: string;
  readonly recovery: string;
}

const c = (
  id: string,
  category: BoundaryCategory,
  result: string,
  signal: string,
  containment: string,
  recovery: string,
): BoundaryCase => ({ id, category, result, signal, containment, recovery });

/**
 * The FR-010 case matrix: every case names the authoritative result or
 * denial, a non-sensitive signal, its containment and the recovery.
 */
export const LMS_BOUNDARY_CASES: readonly BoundaryCase[] = [
  c(
    'wrong_scope',
    'anchor',
    'deny_404',
    'scope_denied',
    'no_read_or_write',
    'correct_scope_and_retry',
  ),
  c(
    'conflicting_anchor',
    'anchor',
    'deny_409',
    'anchor_conflict',
    'draft_retained',
    'reload_and_reapply',
  ),
  c(
    'absent_payload',
    'payload',
    'deny_400',
    'payload_denied',
    'draft_retained',
    'complete_payload',
  ),
  c(
    'competing_payload',
    'payload',
    'deny_409',
    'payload_denied',
    'draft_retained',
    'choose_one_payload',
  ),
  c(
    'wrong_type_payload',
    'payload',
    'deny_400',
    'payload_denied',
    'draft_retained',
    'correct_type',
  ),
  c(
    'unaccepted_object',
    'payload',
    'deny_422',
    'object_denied',
    'object_quarantined',
    'replace_object',
  ),
  c(
    'infected_object',
    'payload',
    'deny_422',
    'object_denied',
    'object_quarantined',
    'operator_review',
  ),
  c(
    'due_boundary_instant',
    'submission',
    'server_instant_decides',
    'boundary_evaluated',
    'original_receipt_kept',
    'request_extension',
  ),
  c(
    'extension_lateness_race',
    'submission',
    'current_policy_once',
    'race_resolved',
    'original_receipt_kept',
    'operator_correction',
  ),
  c(
    'duplicate_submission',
    'submission',
    'same_attempt_replayed',
    'duplicate_replayed',
    'single_attempt',
    'none_needed',
  ),
  c(
    'partial_submission',
    'submission',
    'pending_explicit',
    'submission_pending',
    'draft_retained',
    'resend_same_intent',
  ),
  c(
    'lost_response',
    'submission',
    'same_attempt_reconciled',
    'indeterminate_reconciled',
    'single_attempt',
    'resend_same_intent',
  ),
  c(
    'attempt_allocation',
    'submission',
    'allocated_once',
    'attempt_allocated',
    'single_attempt',
    'none_needed',
  ),
  c(
    'timed_attempt_crash',
    'offline_recovery',
    'answers_preserved_deadline_unchanged',
    'save_signal',
    'deadline_not_extended',
    'accommodation_recovery',
  ),
  c(
    'clock_tamper',
    'offline_recovery',
    'server_time_authoritative',
    'timing_signal',
    'deadline_not_extended',
    'technical_recovery',
  ),
  c(
    'network_disconnect',
    'offline_recovery',
    'never_misconduct',
    'timing_signal',
    'deadline_not_extended',
    'continue_when_connected',
  ),
  c(
    'answer_key_leak',
    'key',
    'serialization_refused',
    'leakage_signal',
    'package_contained',
    'rebuild_package',
  ),
  c(
    'scoring_correction_race',
    'scoring',
    'immutable_result_superseded',
    'correction_recorded',
    'original_result_kept',
    'publish_correction',
  ),
  c(
    'report_moderation_appeal',
    'moderation',
    'authorized_transition_only',
    'moderation_signal',
    'minimum_evidence_kept',
    'appeal_path',
  ),
  c(
    'provider_outage',
    'provider',
    'no_second_effect',
    'provider_pending',
    'single_provider_effect',
    'retry_same_identity',
  ),
  c(
    'recording_withdrawal',
    'provider',
    'recording_quarantined',
    'consent_withdrawn',
    'not_published',
    'operator_purge',
  ),
  c(
    'cached_revocation',
    'offline_recovery',
    'partition_locked',
    'cache_revoked',
    'no_further_access',
    'request_access',
  ),
  c(
    'device_loss',
    'offline_recovery',
    'partition_locked_on_contact',
    'device_lost',
    'no_recall_claimed',
    'lock_and_purge',
  ),
];

/** Categories a matrix must cover for every enabled operation. */
export const BOUNDARY_CATEGORIES: readonly BoundaryCategory[] = [
  'anchor',
  'payload',
  'submission',
  'key',
  'scoring',
  'moderation',
  'provider',
  'offline_recovery',
];

/** Categories with no fully-defined case (empty means complete). */
export function boundaryMatrixGaps(cases: readonly BoundaryCase[]): string[] {
  const complete = (b: BoundaryCase): boolean =>
    [b.result, b.signal, b.containment, b.recovery].every(
      (v) => typeof v === 'string' && v.trim() !== '',
    );
  return BOUNDARY_CATEGORIES.filter(
    (cat) => !cases.some((b) => b.category === cat && complete(b)),
  );
}
