/**
 * BPB-RESEARCH-SUPERVISION FR-004 / FR-018 / US-77.2 - supervisor eligibility,
 * conflicts, versioned capacity and atomic arbitration.
 *
 * Pure fail-closed verdicts. A programme supervision rule is a versioned input
 * with NO defaults: no rule, an out-of-window rule, or a rule without an explicit
 * capacity refuses with RULE_NOT_CONFIGURED and the pending state names the
 * programme decision. Qualifications, conflicts and workload are checked at the
 * instant of the decision; an expired qualification or effective assignment
 * denies the dependent approval while the proposal version itself remains.
 *
 * The capacity race (0606-AC-001) is arbitrated by the DATABASE in the service
 * layer (serialised per supervisor). `admitCapacityRequests` is the reference
 * model of that serial order used by the spec: it admits requests one at a time
 * and never lets the load exceed the versioned capacity.
 *
 * Spec: features/feature-77-research-supervision.md FR-004, FR-018, US-77.2, and
 * Edge Cases (qualification expires the day before approval; two chairs race for
 * the last slot; supervisor is a relative or co-author).
 */

export interface SupervisorQualification {
  readonly code: string;
  readonly validFrom: number;
  readonly validTo: number | null;
}

export interface SupervisionRule {
  readonly version: string;
  readonly programmeId: string;
  readonly validFrom: number;
  readonly validTo: number | null;
  readonly requiredQualifications: readonly string[];
  /** Null means the programme has not decided a capacity: refuse, never default. */
  readonly capacity: number | null;
  readonly requiresProposalReview: boolean;
  readonly coSupervisorAllowed: boolean;
}

export interface SupervisorFacts {
  readonly supervisorId: string;
  readonly qualifications: readonly SupervisorQualification[];
  /** Persons with a declared or detected relationship (relative, co-author, etc.). */
  readonly declaredConflictPersonIds: readonly string[];
  readonly currentLoad: number;
}

export interface SupervisionRequest {
  readonly studentId: string;
  readonly now: number;
  readonly proposalReviewed: boolean;
  readonly role: 'supervisor' | 'co_supervisor';
}

export type SupervisionRefusalCode =
  | 'RULE_NOT_CONFIGURED'
  | 'SUPERVISOR_NOT_ELIGIBLE'
  | 'CONFLICT_OF_INTEREST'
  | 'CAPACITY_EXCEEDED'
  | 'AUTHORITY_MISSING';

export type SupervisionVerdict =
  | {
      readonly ok: true;
      readonly ruleVersion: string;
      readonly continuityRequired: false;
    }
  | {
      readonly ok: false;
      readonly code: SupervisionRefusalCode;
      readonly pendingDecision: string | null;
      /** Conflicts require recusal or a continuity plan, and remain appealable. */
      readonly continuityRequired: boolean;
    };

const refuse = (
  code: SupervisionRefusalCode,
  pendingDecision: string | null = null,
  continuityRequired = false,
): SupervisionVerdict => ({
  ok: false,
  code,
  pendingDecision,
  continuityRequired,
});

const qualificationCurrent = (
  qualification: SupervisorQualification,
  now: number,
): boolean =>
  now >= qualification.validFrom &&
  (qualification.validTo === null || now < qualification.validTo);

/**
 * Decides whether one supervisor (or co-supervisor) may be assigned to one student
 * under one versioned rule. Checks run in a fixed order and the first refusal
 * wins, so each denial carries exactly one code.
 */
export function evaluateSupervisionAssignment(
  rule: SupervisionRule | null,
  supervisor: SupervisorFacts,
  request: SupervisionRequest,
): SupervisionVerdict {
  if (rule === null)
    return refuse('RULE_NOT_CONFIGURED', 'programme supervision rule');
  const inWindow =
    request.now >= rule.validFrom &&
    (rule.validTo === null || request.now < rule.validTo);
  if (!inWindow)
    return refuse('RULE_NOT_CONFIGURED', 'current programme supervision rule');
  if (rule.capacity === null)
    return refuse('RULE_NOT_CONFIGURED', 'programme supervision capacity');
  if (request.role === 'co_supervisor' && !rule.coSupervisorAllowed) {
    return refuse('SUPERVISOR_NOT_ELIGIBLE');
  }
  const current = new Set(
    supervisor.qualifications
      .filter((qualification) =>
        qualificationCurrent(qualification, request.now),
      )
      .map((qualification) => qualification.code),
  );
  if (rule.requiredQualifications.some((code) => !current.has(code))) {
    return refuse('SUPERVISOR_NOT_ELIGIBLE');
  }
  if (supervisor.declaredConflictPersonIds.includes(request.studentId)) {
    return refuse('CONFLICT_OF_INTEREST', null, true);
  }
  if (rule.requiresProposalReview && !request.proposalReviewed) {
    return refuse('AUTHORITY_MISSING', 'proposal review');
  }
  if (supervisor.currentLoad >= rule.capacity)
    return refuse('CAPACITY_EXCEEDED');
  return { ok: true, ruleVersion: rule.version, continuityRequired: false };
}

/**
 * Reference model of the serialised capacity race: requests are admitted in the
 * given order; each admission requires the load to be below the versioned
 * capacity at that moment. Returns one outcome per request.
 */
export function admitCapacityRequests(
  currentLoad: number,
  capacity: number,
  requestIds: readonly string[],
): {
  readonly admitted: readonly string[];
  readonly rejected: readonly string[];
  readonly finalLoad: number;
} {
  let load = currentLoad;
  const admitted: string[] = [];
  const rejected: string[] = [];
  for (const requestId of requestIds) {
    if (load < capacity) {
      load += 1;
      admitted.push(requestId);
    } else {
      rejected.push(requestId);
    }
  }
  return { admitted, rejected, finalLoad: load };
}

/** Approval binds the exact examined proposal version and a reason (FR-004). */
export function bindSupervisionApproval(
  approval: { readonly approvedVersion: number; readonly reason: string },
  currentVersion: number,
): { ok: true } | { ok: false; code: 'VERSION_CONFLICT' | 'REASON_REQUIRED' } {
  if (approval.reason.trim() === '')
    return { ok: false, code: 'REASON_REQUIRED' };
  if (approval.approvedVersion !== currentVersion)
    return { ok: false, code: 'VERSION_CONFLICT' };
  return { ok: true };
}
