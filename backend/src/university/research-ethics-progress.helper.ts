/**
 * BPB-RESEARCH-SUPERVISION FR-007 / FR-008 / US-77.4 - ethics scope gate and progress.
 *
 * Pure verdicts. A collection write is allowed only when an EthicsSafetyApproval
 * that is active, for this project, inside its window (evaluated at the write
 * instant) covers every requested scope item (subject class, site, hazard).
 * Suspension or revocation takes effect at its recorded instant: a collection at
 * or after that instant fails before effect and exposes the required review.
 * Data recorded before the suspension is retained per policy, never deleted here.
 *
 * Progress check-ins follow a programme-approved frequency rule with NO default
 * (no quarterly fallback). A missing rule refuses with RULE_NOT_CONFIGURED. A
 * progress record discloses only to the minimum audience the rule names.
 *
 * Spec: features/feature-77-research-supervision.md FR-007, FR-008, US-77.4 and
 * Edge Cases (ethics suspended while a student is offline in the field).
 */

export const ETHICS_SUBJECT_CLASSES = [
  'people',
  'animals',
  'sensitive_data',
  'hazardous_work',
  'external_site',
] as const;
export type EthicsSubjectClass = (typeof ETHICS_SUBJECT_CLASSES)[number];

export interface EthicsSafetyApproval {
  readonly approvalId: string;
  readonly projectId: string;
  readonly scope: readonly EthicsSubjectClass[];
  readonly siteIds: readonly string[];
  readonly validFrom: number;
  readonly validTo: number | null;
  readonly state: 'active' | 'suspended' | 'revoked';
  /** Instant the suspension or revocation took effect; null while active. */
  readonly stateChangedAt: number | null;
}

export interface CollectionRequest {
  readonly projectId: string;
  readonly subjects: readonly EthicsSubjectClass[];
  readonly siteIds: readonly string[];
  readonly at: number;
}

export type CollectionVerdict =
  | { readonly allowed: true }
  | {
      readonly allowed: false;
      readonly code: 'ETHICS_SCOPE_REVOKED' | 'AUTHORITY_MISSING';
      readonly reviewRequired: boolean;
      readonly pendingDecision: 'ethics approval' | null;
    };

/** True only when the approval is in force for the instant and covers the request. */
function coversRequest(
  approval: EthicsSafetyApproval,
  request: CollectionRequest,
): boolean {
  if (approval.projectId !== request.projectId) return false;
  if (request.at < approval.validFrom) return false;
  if (approval.validTo !== null && request.at >= approval.validTo) return false;
  if (approval.state === 'revoked' || approval.state === 'suspended') {
    // A state change takes effect from its recorded instant only.
    if (
      approval.stateChangedAt === null ||
      request.at >= approval.stateChangedAt
    )
      return false;
  }
  const subjectsCovered = request.subjects.every((subject) =>
    approval.scope.includes(subject),
  );
  const sitesCovered = request.siteIds.every((site) =>
    approval.siteIds.includes(site),
  );
  return subjectsCovered && sitesCovered;
}

/**
 * Decides one collection write. A revoked or suspended approval is reported as
 * ETHICS_SCOPE_REVOKED with a review; no approval at all is AUTHORITY_MISSING.
 */
export function evaluateCollectionWrite(
  approvals: readonly EthicsSafetyApproval[],
  request: CollectionRequest,
): CollectionVerdict {
  if (approvals.some((approval) => coversRequest(approval, request)))
    return { allowed: true };
  const revokedOrSuspended = approvals.some(
    (approval) =>
      approval.projectId === request.projectId &&
      (approval.state === 'revoked' || approval.state === 'suspended') &&
      approval.stateChangedAt !== null &&
      request.at >= approval.stateChangedAt,
  );
  if (revokedOrSuspended) {
    return {
      allowed: false,
      code: 'ETHICS_SCOPE_REVOKED',
      reviewRequired: true,
      pendingDecision: null,
    };
  }
  return {
    allowed: false,
    code: 'AUTHORITY_MISSING',
    reviewRequired: false,
    pendingDecision: 'ethics approval',
  };
}

export interface ProgressRule {
  readonly version: string;
  /** Interval in days set by the programme; null means not configured (no default). */
  readonly frequencyDays: number | null;
  readonly minimumAudience: readonly ('student_self' | 'supervisor_assigned')[];
}

export type ProgressVerdict =
  | {
      readonly ok: true;
      readonly dueAt: number;
      readonly audience: readonly string[];
    }
  | { readonly ok: false; readonly code: 'RULE_NOT_CONFIGURED' };

const DAY_MS = 24 * 60 * 60 * 1000;

/** Next due instant for a check-in under the programme's own frequency. */
export function evaluateProgressCheckIn(
  rule: ProgressRule | null,
  lastCheckInAt: number | null,
  now: number,
): ProgressVerdict {
  if (
    rule === null ||
    rule.frequencyDays === null ||
    !Number.isInteger(rule.frequencyDays) ||
    rule.frequencyDays < 1
  ) {
    return { ok: false, code: 'RULE_NOT_CONFIGURED' };
  }
  const base = lastCheckInAt ?? now;
  return {
    ok: true,
    dueAt: base + rule.frequencyDays * DAY_MS,
    audience: [...rule.minimumAudience],
  };
}
