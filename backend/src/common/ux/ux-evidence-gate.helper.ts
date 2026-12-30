/**
 * Feature 40 FR-003 / FR-004 / FR-005 / FR-014, US-40.4
 * (BP-UX-ATTENDANCE-RESEARCH-001, BP-UX-DESIGN-RELEASE-GATES-001,
 * BP-UX-OUTCOME-OBSERVATION-001).
 *
 * Design approval and release acceptance are separate evidence gates:
 * - a reviewed wireflow may authorize implementation, never release;
 * - a component test, screenshot or mockup never supports a user-success claim;
 * - only deployed-journey synthetics, approved outcome signals, a
 *   rollback/disable rehearsal and an observation window support a production
 *   claim, and only for the environment they ran in;
 * - missing locale, state, accessibility, recovery or representative-task
 *   evidence blocks the claimed journey completion.
 *
 * Records mirror the CONTROL_PLANE table `ux_evidence_records`. That table
 * has no environment column, rollback-rehearsal kind or outcome-signal kind
 * (spec Data Model); evidence missing those facts cannot support a claim, so
 * the gate stays closed (fail-closed) until the owner extends the record.
 */

export const UX_EVIDENCE_KINDS = [
  'WIREFLOW_REVIEW',
  'USABILITY_SESSION',
  'DEPLOYED_SYNTHETIC',
  'OBSERVATION_WINDOW',
] as const;
export type UxEvidenceKind = (typeof UX_EVIDENCE_KINDS)[number];

/** Artifacts that never count as release or user-success evidence. */
export const UX_INSUFFICIENT_ARTIFACTS = [
  'COMPONENT_TEST',
  'SCREENSHOT',
  'MOCKUP',
  'DEVELOPER_RUN',
] as const;

export interface UxEvidenceRecord {
  journey_id: string;
  kind: UxEvidenceKind | (typeof UX_INSUFFICIENT_ARTIFACTS)[number];
  artifact_digest: string;
  device: string | null;
  locale: string | null;
  result: 'PASS' | 'FAIL';
  recorded_at: string;
  /** Not stored by the current table; required for a production claim. */
  environment?: string | null;
  /** USABILITY_SESSION only: the condition the session covered. */
  condition?: UxAttendanceCondition | null;
  /** USABILITY_SESSION only: facilitator independent of the developers. */
  independent?: boolean;
}

export type UxRequiredFacet =
  'locale' | 'state' | 'accessibility' | 'recovery' | 'representative_task';

export interface UxJourneyClaim {
  journey_id: string;
  environment: string;
  required_locales: readonly string[];
  /** Facets the caller has separately evidenced (state model, a11y run...). */
  evidenced_facets: readonly UxRequiredFacet[];
  rollback_rehearsal_digest?: string | null;
  outcome_signals_approved?: boolean;
}

export type UxGateVerdict =
  { admitted: true } | { admitted: false; missing: string[] };

const DIGEST = /^[a-f0-9]{64}$/;
const REQUIRED_FACETS: readonly UxRequiredFacet[] = [
  'locale',
  'state',
  'accessibility',
  'recovery',
  'representative_task',
];

function usable(r: UxEvidenceRecord, journey: string): boolean {
  return (
    r.journey_id === journey &&
    r.result === 'PASS' &&
    DIGEST.test(r.artifact_digest) &&
    !(UX_INSUFFICIENT_ARTIFACTS as readonly string[]).includes(r.kind)
  );
}

/** FR-005: a wireflow review authorizes implementation only. */
export function implementationAuthorized(
  records: readonly UxEvidenceRecord[],
  journey: string,
): boolean {
  return records.some(
    (r) => usable(r, journey) && r.kind === 'WIREFLOW_REVIEW',
  );
}

/** FR-005 / FR-014: release acceptance of a journey claim in one environment. */
export function releaseAcceptance(
  claim: UxJourneyClaim,
  records: readonly UxEvidenceRecord[],
): UxGateVerdict {
  const ok = records.filter((r) => usable(r, claim.journey_id));
  const inEnv = ok.filter((r) => r.environment === claim.environment);
  const missing: string[] = [];
  if (!inEnv.some((r) => r.kind === 'DEPLOYED_SYNTHETIC'))
    missing.push('deployed_synthetic');
  if (!inEnv.some((r) => r.kind === 'OBSERVATION_WINDOW'))
    missing.push('observation_window');
  if (!ok.some((r) => r.kind === 'USABILITY_SESSION'))
    missing.push('usability_session');
  if (!DIGEST.test(claim.rollback_rehearsal_digest ?? ''))
    missing.push('rollback_rehearsal');
  if (claim.outcome_signals_approved !== true) missing.push('outcome_signals');
  for (const f of REQUIRED_FACETS)
    if (!claim.evidenced_facets.includes(f)) missing.push(`facet:${f}`);
  for (const l of claim.required_locales) {
    if (!inEnv.some((r) => r.kind === 'DEPLOYED_SYNTHETIC' && r.locale === l))
      missing.push(`locale:${l}`);
  }
  return missing.length === 0
    ? { admitted: true }
    : { admitted: false, missing };
}

// --------------------------------------------- attendance research (FR-003/4)

export const UX_ATTENDANCE_CONDITIONS = [
  'GLOVES_OR_ONE_HAND',
  'TEXT_SCALE',
  'SCREEN_READER',
  'BULK_CONFIRMATION',
  'ROSTER_DRIFT',
] as const;
export type UxAttendanceCondition = (typeof UX_ATTENDANCE_CONDITIONS)[number];

/**
 * FR-003: independent teacher sessions on the NAMED device cover every
 * condition. `namedDevice` is null until OWNER-UX-001-DEVICE names it, and
 * then the gate cannot pass.
 */
export function attendanceResearchVerdict(
  records: readonly UxEvidenceRecord[],
  journey: string,
  namedDevice: string | null,
): UxGateVerdict {
  if (!namedDevice) return { admitted: false, missing: ['named_device'] };
  const sessions = records.filter(
    (r) =>
      usable(r, journey) &&
      r.kind === 'USABILITY_SESSION' &&
      r.independent === true &&
      r.device === namedDevice,
  );
  const missing = UX_ATTENDANCE_CONDITIONS.filter(
    (c) => !sessions.some((s) => s.condition === c),
  ).map((c) => `condition:${c}`);
  return missing.length === 0
    ? { admitted: true }
    : { admitted: false, missing };
}

export interface UxRegisterCommitMeasurement {
  device: string;
  network_profile: string;
  learners: number;
  completed_end_to_end: boolean;
  artifact_digest: string;
}

export interface UxNarrowingReceipt {
  kind: 'NARROWING_RECEIPT';
  withdrawn_rows: readonly string[];
  reason: 'REGISTER_COMMIT_NOT_PROVEN';
  measurement_digest: string | null;
}

/** Network profiles no better than Lighthouse "Slow 4G". */
export const UX_CONSTRAINED_PROFILES: readonly string[] = [
  'SLOW_4G',
  'SLOW_3G',
];

/**
 * FR-004: the portal attendance exception ships only if a 50-learner register
 * commit completes end to end on the named phone over the constrained
 * profile; otherwise the attendance rows are withdrawn by narrowing receipt.
 */
export function attendanceRegisterVerdict(
  m: UxRegisterCommitMeasurement | null,
  namedDevice: string | null,
  attendanceRows: readonly string[],
): { ship: true } | { ship: false; receipt: UxNarrowingReceipt } {
  const proven =
    !!m &&
    !!namedDevice &&
    m.device === namedDevice &&
    UX_CONSTRAINED_PROFILES.includes(m.network_profile) &&
    m.learners >= 50 &&
    m.completed_end_to_end &&
    DIGEST.test(m.artifact_digest);
  if (proven) return { ship: true };
  return {
    ship: false,
    receipt: {
      kind: 'NARROWING_RECEIPT',
      withdrawn_rows: [...attendanceRows],
      reason: 'REGISTER_COMMIT_NOT_PROVEN',
      measurement_digest:
        m && DIGEST.test(m.artifact_digest) ? m.artifact_digest : null,
    },
  };
}
