/**
 * Feature 40 FR-003 / FR-004 / FR-005 / FR-014 (US-40.4): design approval,
 * usability research and production outcomes are separate evidence gates.
 *
 * Pure verdict functions. They only say whether recorded evidence is
 * COMPLETE for a claim; they never approve a release (release acceptance and
 * PROFILE-R1/R2 receipts remain owner acts) and never enable an operation.
 * Records come from the release-evidence tooling (`ux_evidence_records`,
 * CONTROL_PLANE class, release-tooling write role only); the portal never
 * writes them.
 */

/** Kinds that are recorded artifacts and may count as evidence. */
export const UX_ACCEPTED_EVIDENCE_KINDS = [
  'WIREFLOW_REVIEW',
  'USABILITY_SESSION',
  'DEPLOYED_SYNTHETIC',
  'OBSERVATION_WINDOW',
  'JOURNEY_RUN',
  'MANUAL_SCRIPT',
  'REVIEWED_RECEIPT',
  'ROLLBACK_REHEARSAL',
  'OUTCOME_SIGNAL',
] as const;
/** Kinds that are never evidence for a completion or success claim (SC-006). */
export const UX_NON_EVIDENCE_KINDS = ['COMPONENT_TEST', 'SCREENSHOT', 'MOCKUP', 'DEVELOPER_RUN', 'EMULATED_RUN'] as const;

export type UxEvidenceKind = (typeof UX_ACCEPTED_EVIDENCE_KINDS)[number] | (typeof UX_NON_EVIDENCE_KINDS)[number];
export type UxEvidenceFacet = 'LOCALE' | 'STATE' | 'ACCESSIBILITY' | 'RECOVERY' | 'REPRESENTATIVE_TASK';
export const UX_COMPLETION_FACETS: readonly UxEvidenceFacet[] = [
  'LOCALE',
  'STATE',
  'ACCESSIBILITY',
  'RECOVERY',
  'REPRESENTATIVE_TASK',
];

export interface UxEvidenceRecord {
  journeyId: string;
  kind: UxEvidenceKind;
  facet?: UxEvidenceFacet;
  /** SHA-256 hex digest of the retained artifact (session recording, run log). */
  artifactDigest: string;
  result: 'PASS' | 'FAIL';
  environment?: string;
  /** Deployed artifact the evidence ran against (FR-014). */
  deployedArtifactDigest?: string;
  device?: string;
  recordedAt: string;
}

export interface UxIgnoredEvidence {
  kind: UxEvidenceKind;
  reason: 'NOT_EVIDENCE' | 'NO_ARTIFACT' | 'OTHER_JOURNEY' | 'OTHER_ENVIRONMENT' | 'OTHER_ARTIFACT' | 'EMULATION_IS_NOT_A_SESSION' | 'NOT_NAMED_DEVICE';
}

const DIGEST = /^[0-9a-f]{64}$/;

function screen(r: UxEvidenceRecord, journeyId: string): UxIgnoredEvidence | null {
  if (r.journeyId !== journeyId) return { kind: r.kind, reason: 'OTHER_JOURNEY' };
  if ((UX_NON_EVIDENCE_KINDS as readonly string[]).includes(r.kind)) return { kind: r.kind, reason: 'NOT_EVIDENCE' };
  if (!DIGEST.test(r.artifactDigest)) return { kind: r.kind, reason: 'NO_ARTIFACT' };
  return null;
}

export interface UxReleaseGateVerdict {
  journeyId: string;
  /** A reviewed wireflow authorizes implementation only. */
  implementationAuthorized: boolean;
  /** EVIDENCE_COMPLETE is not an approval; it only lifts this gate's block. */
  completion: 'BLOCKED' | 'EVIDENCE_COMPLETE';
  missing: UxEvidenceFacet[];
  ignored: UxIgnoredEvidence[];
}

/** FR-005: a reviewed wireflow can never close release acceptance. */
export function releaseGateVerdict(journeyId: string, records: ReadonlyArray<UxEvidenceRecord>): UxReleaseGateVerdict {
  const ignored: UxIgnoredEvidence[] = [];
  const usable: UxEvidenceRecord[] = [];
  for (const r of records) {
    const why = screen(r, journeyId);
    if (why) ignored.push(why);
    else usable.push(r);
  }
  const implementationAuthorized = usable.some((r) => r.kind === 'WIREFLOW_REVIEW' && r.result === 'PASS');
  const missing = UX_COMPLETION_FACETS.filter(
    (facet) => !usable.some((r) => r.kind !== 'WIREFLOW_REVIEW' && r.facet === facet && r.result === 'PASS'),
  );
  return {
    journeyId,
    implementationAuthorized,
    completion: missing.length === 0 ? 'EVIDENCE_COMPLETE' : 'BLOCKED',
    missing,
    ignored,
  };
}

export type UxOutcomeRequirement = 'DEPLOYED_SYNTHETIC' | 'OUTCOME_SIGNAL' | 'ROLLBACK_REHEARSAL' | 'OBSERVATION_WINDOW';
export const UX_OUTCOME_REQUIREMENTS: readonly UxOutcomeRequirement[] = [
  'DEPLOYED_SYNTHETIC',
  'OUTCOME_SIGNAL',
  'ROLLBACK_REHEARSAL',
  'OBSERVATION_WINDOW',
];

export interface UxOutcomeClaimVerdict {
  journeyId: string;
  environment: string;
  deployedArtifactDigest: string;
  status: 'SUPPORTED' | 'NOT_SUPPORTED';
  missing: UxOutcomeRequirement[];
  ignored: UxIgnoredEvidence[];
}

/**
 * FR-014: a UX success claim binds one deployed artifact in one environment.
 * Component tests never count; evidence from another environment or another
 * artifact never transfers.
 */
export function outcomeClaimVerdict(
  journeyId: string,
  claim: { environment: string; deployedArtifactDigest: string },
  records: ReadonlyArray<UxEvidenceRecord>,
): UxOutcomeClaimVerdict {
  const ignored: UxIgnoredEvidence[] = [];
  const usable: UxEvidenceRecord[] = [];
  for (const r of records) {
    const why = screen(r, journeyId);
    if (why) ignored.push(why);
    else if (r.environment !== claim.environment) ignored.push({ kind: r.kind, reason: 'OTHER_ENVIRONMENT' });
    else if (
      (r.kind === 'DEPLOYED_SYNTHETIC' || r.kind === 'OBSERVATION_WINDOW') &&
      r.deployedArtifactDigest !== claim.deployedArtifactDigest
    ) {
      ignored.push({ kind: r.kind, reason: 'OTHER_ARTIFACT' });
    } else usable.push(r);
  }
  const missing = UX_OUTCOME_REQUIREMENTS.filter((k) => !usable.some((r) => r.kind === k && r.result === 'PASS'));
  return {
    journeyId,
    environment: claim.environment,
    deployedArtifactDigest: claim.deployedArtifactDigest,
    status: missing.length === 0 && DIGEST.test(claim.deployedArtifactDigest) ? 'SUPPORTED' : 'NOT_SUPPORTED',
    missing,
    ignored,
  };
}

/** FR-003: the conditions every attendance usability round must cover. */
export type UxAttendanceCondition = 'GLOVES_OR_ONE_HAND' | 'TEXT_SCALE' | 'SCREEN_READER' | 'BULK_CONFIRMATION' | 'ROSTER_DRIFT';
export const UX_ATTENDANCE_CONDITIONS: readonly UxAttendanceCondition[] = [
  'GLOVES_OR_ONE_HAND',
  'TEXT_SCALE',
  'SCREEN_READER',
  'BULK_CONFIRMATION',
  'ROSTER_DRIFT',
];
/** FR-004 / NFR Scale: the register size the named phone must commit. */
export const UX_ATTENDANCE_REGISTER_SIZE = 50;

export interface UxAttendanceSession {
  kind: UxEvidenceKind;
  participant: 'INDEPENDENT_TEACHER' | 'DEVELOPER' | 'OPERATOR';
  device: string;
  network: 'CONSTRAINED' | 'UNCONSTRAINED';
  condition: UxAttendanceCondition;
  outcome: 'COMPLETED' | 'FAILED';
  artifactDigest: string;
}
export interface UxRegisterCommitMeasurement {
  kind: UxEvidenceKind;
  device: string;
  network: 'CONSTRAINED' | 'UNCONSTRAINED';
  learners: number;
  completed: boolean;
  artifactDigest: string;
}
export interface UxAttendanceResearchVerdict {
  status: 'BLOCKED' | 'EVIDENCE_COMPLETE' | 'WITHDRAW_ATTENDANCE_ROWS';
  namedDeviceDecided: boolean;
  missingConditions: UxAttendanceCondition[];
  commitMeasured: boolean;
  ignored: UxIgnoredEvidence[];
}

/**
 * FR-003 / FR-004. `namedDevice` is null until OWNER-UX-001-DEVICE names the
 * phone; until then the gate stays BLOCKED. Emulation, screenshots and
 * developer success never count. A measured 50-learner commit that fails on
 * the named phone over the constrained profile withdraws the attendance rows.
 */
export function attendanceResearchVerdict(input: {
  namedDevice: string | null;
  sessions: ReadonlyArray<UxAttendanceSession>;
  commit: UxRegisterCommitMeasurement | null;
}): UxAttendanceResearchVerdict {
  const ignored: UxIgnoredEvidence[] = [];
  const device = input.namedDevice;
  const qualifies = (kind: UxEvidenceKind, dev: string, digest: string): boolean => {
    if (kind === 'EMULATED_RUN') ignored.push({ kind, reason: 'EMULATION_IS_NOT_A_SESSION' });
    else if ((UX_NON_EVIDENCE_KINDS as readonly string[]).includes(kind)) ignored.push({ kind, reason: 'NOT_EVIDENCE' });
    else if (!DIGEST.test(digest)) ignored.push({ kind, reason: 'NO_ARTIFACT' });
    else if (device === null || dev !== device) ignored.push({ kind, reason: 'NOT_NAMED_DEVICE' });
    else return true;
    return false;
  };
  const covered = new Set<UxAttendanceCondition>();
  for (const s of input.sessions) {
    if (!qualifies(s.kind, s.device, s.artifactDigest)) continue;
    if (s.kind !== 'USABILITY_SESSION' || s.participant !== 'INDEPENDENT_TEACHER') {
      ignored.push({ kind: s.kind, reason: 'NOT_EVIDENCE' });
      continue;
    }
    if (s.network === 'CONSTRAINED') covered.add(s.condition);
  }
  const c = input.commit;
  const commitValid =
    c !== null &&
    qualifies(c.kind, c.device, c.artifactDigest) &&
    c.network === 'CONSTRAINED' &&
    c.learners >= UX_ATTENDANCE_REGISTER_SIZE;
  const missingConditions = UX_ATTENDANCE_CONDITIONS.filter((k) => !covered.has(k));
  let status: UxAttendanceResearchVerdict['status'] = 'BLOCKED';
  if (commitValid && c && !c.completed) status = 'WITHDRAW_ATTENDANCE_ROWS';
  else if (device !== null && commitValid && missingConditions.length === 0) status = 'EVIDENCE_COMPLETE';
  return { status, namedDeviceDecided: device !== null, missingConditions, commitMeasured: commitValid, ignored };
}

/**
 * Emulation parameters for the Playwright low-end run (Lighthouse "Slow 4G"
 * and its mobile CPU slowdown). These are a test profile, not an approved
 * budget: no numeric budget is approved (OWNER-UX-001-BUDGETS).
 */
export const UX_CONSTRAINED_NETWORK = { downloadKbps: 1600, uploadKbps: 750, rttMs: 150 } as const;
export const UX_LOWEND_CPU_SLOWDOWN = 4;
