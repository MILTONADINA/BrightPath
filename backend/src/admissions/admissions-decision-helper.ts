import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { inForce } from './admissions-effective-window.helper';
import {
  AdmissionsDecisionScoreEvidenceDto,
  DecisionBaseVersionsDto,
  RecordDecisionDto,
} from './dto/record-decision.dto';

/** Duplicate/shared-contact candidate evaluation returned with a decision. */
export interface CandidateWarning {
  evaluated: boolean;
  status: 'NO_CANDIDATE_SOURCE' | 'NO_CANDIDATES' | 'CANDIDATES_PRESENT';
  candidate_application_ids: string[];
}

export interface StoredScoreEvidence {
  label: 'EVIDENCE_ONLY';
  value: number;
  scale_max: number;
  source_ref: string;
}

export interface DecisionView {
  id: string;
  application_id: string;
  outcome: string;
  reasons: Prisma.JsonValue;
  decision_version: number;
  notice_state: string;
  intent_id: string;
  created_at: Date;
  score_evidence: StoredScoreEvidence | null;
  candidate_warning: CandidateWarning;
}

export interface StoredDecision {
  id: string;
  organization_id: string;
  application_id: string;
  outcome: string;
  reasons: Prisma.JsonValue;
  decision_version: number;
  notice_state: string;
  intent_id: string;
  created_at: Date;
  score_evidence?: Prisma.JsonValue | null;
}

/**
 * Injection token for a reviewed duplicate/shared-contact candidate source. The
 * source answers with application ids only, from server-side matching that never
 * uses email or phone (FR-014). No source is bound: the decision then reports
 * `evaluated: false` instead of guessing, and nothing is ever merged.
 */
export const ADMISSIONS_DECISION_CANDIDATES = Symbol(
  'ADMISSIONS_DECISION_CANDIDATES',
);

export interface AdmissionsDecisionCandidateSource {
  candidatesFor(
    tenantId: string,
    organizationId: string,
    applicationId: string,
  ): Promise<readonly string[]>;
}

const MAX_CANDIDATES = 20;

/** Evaluate candidates for one application; never merges or links anything. */
export async function evaluateCandidates(
  source: AdmissionsDecisionCandidateSource | undefined,
  tenantId: string,
  organizationId: string,
  applicationId: string,
): Promise<CandidateWarning> {
  if (!source) {
    return {
      evaluated: false,
      status: 'NO_CANDIDATE_SOURCE',
      candidate_application_ids: [],
    };
  }
  const ids = (
    await source.candidatesFor(tenantId, organizationId, applicationId)
  )
    .filter((id) => id !== applicationId)
    .slice(0, MAX_CANDIDATES);
  return {
    evaluated: true,
    status: ids.length > 0 ? 'CANDIDATES_PRESENT' : 'NO_CANDIDATES',
    candidate_application_ids: [...ids],
  };
}

export function deciderConflicted(): DomainException {
  return new DomainException(
    ErrorCode.ADMISSIONS_REVIEW_CONFLICT_DECLARED,
    'You declared a conflict, so you cannot decide this application.',
  );
}

/**
 * Refuse a conflicted decider before anything is written: a declared conflict on
 * the request, or a conflict already on record for this decider and application.
 */
export async function assertDeciderNotConflicted(
  reader: Pick<Prisma.TransactionClient, 'admission_reviews'>,
  scope: {
    tenantId: string;
    organizationId: string;
    applicationId: string;
    deciderId: string;
  },
  declared: boolean,
): Promise<void> {
  if (declared !== false) throw deciderConflicted();
  const onRecord = await reader.admission_reviews.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      application_id: scope.applicationId,
      reviewer_id: scope.deciderId,
      conflict_declared: true,
    },
    select: { id: true },
  });
  if (onRecord) throw deciderConflicted();
}

const SCORE_VOCABULARY =
  /\b(score|scores|scored|scoring|rank|ranked|ranking|percentile|points)\b/i;

/** True when a reason rests on a score rather than standing as a human reason. */
export function reasonRestsOnScore(
  reason: string,
  score: AdmissionsDecisionScoreEvidenceDto | null,
): boolean {
  if (SCORE_VOCABULARY.test(reason)) return true;
  if (score && reason.toLowerCase().includes(score.source_ref.toLowerCase())) {
    return true;
  }
  return false;
}

/**
 * FR-004: a transparent score may assist but never decide. At least one reason
 * must stand without the score; otherwise the decision is refused (422).
 */
export function assertHumanReasonBasis(
  reasons: readonly string[],
  score: AdmissionsDecisionScoreEvidenceDto | null,
): void {
  const human = reasons.filter(
    (reason) => reason.trim().length > 0 && !reasonRestsOnScore(reason, score),
  );
  if (human.length === 0) {
    throw new DomainException(
      ErrorCode.ADMISSIONS_DECISION_SCORE_ONLY_BASIS,
      'A score is evidence only; record at least one human reason that does not rest on it.',
    );
  }
}

export function scoreEvidenceRecord(
  score: AdmissionsDecisionScoreEvidenceDto | null | undefined,
): StoredScoreEvidence | null {
  if (!score) return null;
  return {
    label: 'EVIDENCE_ONLY',
    value: score.value,
    scale_max: score.scale_max,
    source_ref: score.source_ref,
  };
}

export function staleCapacity(): DomainException {
  return new DomainException(
    ErrorCode.ADMISSIONS_DECISION_STALE_CAPACITY,
    'Capacity changed after the packet was read; reopen the current packet.',
  );
}

export function stalePolicy(): DomainException {
  return new DomainException(
    ErrorCode.ADMISSIONS_DECISION_STALE_POLICY,
    'The admissions policy changed after the packet was read; reopen the current packet.',
  );
}

export interface CurrentBasis {
  application_version: number;
  capacity_version_id: string;
  capacity_version: number;
  policy_version_id: string;
  policy_version: number;
}

/**
 * Inside the decision transaction: the capacity and policy versions the packet
 * showed must still be the latest for their programme/period and policy kind in
 * this tenant and school, and inside their effective window (FR-025). An unknown,
 * superseded or out-of-window version is stale (409).
 */
export async function assertCurrentBasis(
  tx: Pick<
    Prisma.TransactionClient,
    'admission_capacity_versions' | 'admission_policy_versions'
  >,
  scope: { tenantId: string; organizationId: string },
  base: DecisionBaseVersionsDto,
): Promise<CurrentBasis> {
  const where = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
  };
  const capacity = await tx.admission_capacity_versions.findFirst({
    where: { ...where, id: base.capacity_version_id },
    select: { id: true, programme_id: true, period_id: true, version: true },
  });
  if (!capacity) throw staleCapacity();
  const latestCapacity = await tx.admission_capacity_versions.findFirst({
    where: {
      ...where,
      programme_id: capacity.programme_id,
      period_id: capacity.period_id,
    },
    orderBy: { version: 'desc' },
    select: { id: true, effective_from: true, effective_to: true },
  });
  if (inForce(latestCapacity)?.id !== capacity.id) throw staleCapacity();

  const policy = await tx.admission_policy_versions.findFirst({
    where: { ...where, id: base.policy_version_id },
    select: { id: true, policy_kind: true, version: true },
  });
  if (!policy) throw stalePolicy();
  const latestPolicy = await tx.admission_policy_versions.findFirst({
    where: { ...where, policy_kind: policy.policy_kind },
    orderBy: { version: 'desc' },
    select: { id: true, effective_from: true, effective_to: true },
  });
  if (inForce(latestPolicy)?.id !== policy.id) throw stalePolicy();

  return {
    application_version: base.application_version,
    capacity_version_id: capacity.id,
    capacity_version: capacity.version,
    policy_version_id: policy.id,
    policy_version: policy.version,
  };
}

export function decisionDuplicate(): DomainException {
  return new DomainException(
    ErrorCode.ADMISSIONS_DECISION_DUPLICATE,
    'This application already has a decision.',
  );
}

/** A replay returns the original decision only for the same application, school and outcome. */
export function assertSameDecision(
  row: StoredDecision,
  applicationId: string,
  dto: RecordDecisionDto,
): void {
  const same =
    row.application_id === applicationId &&
    row.organization_id === dto.organization_id &&
    row.outcome === dto.outcome;
  if (!same) {
    throw new DomainException(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      'This intent was already used for a different decision.',
    );
  }
}

function readScoreEvidence(
  value: Prisma.JsonValue | null | undefined,
): StoredScoreEvidence | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (record.label !== 'EVIDENCE_ONLY') return null;
  return {
    label: 'EVIDENCE_ONLY',
    value: Number(record.value),
    scale_max: Number(record.scale_max),
    source_ref: String(record.source_ref),
  };
}

export function toDecisionView(
  row: StoredDecision,
  candidateWarning: CandidateWarning,
): DecisionView {
  return {
    id: row.id,
    application_id: row.application_id,
    outcome: row.outcome,
    reasons: row.reasons,
    decision_version: row.decision_version,
    notice_state: row.notice_state,
    intent_id: row.intent_id,
    created_at: row.created_at,
    score_evidence: readScoreEvidence(row.score_evidence),
    candidate_warning: candidateWarning,
  };
}

/**
 * The application must be UNDER_REVIEW at the version the packet showed, with a
 * current review marked READY_FOR_DECISION, in this tenant and school. Returns
 * the version for the in-transaction compare-and-set.
 */
export async function loadDecidableApplication(
  reader: Pick<
    Prisma.TransactionClient,
    'admission_applications' | 'admission_reviews'
  >,
  scope: { tenantId: string; organizationId: string; applicationId: string },
  base: DecisionBaseVersionsDto,
): Promise<{ version: number }> {
  const where = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
  };
  const application = await reader.admission_applications.findFirst({
    where: { ...where, id: scope.applicationId },
    select: { id: true, state: true, version: true },
  });
  if (!application) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Application not found.',
    );
  }
  if (application.state === 'DECIDED') throw decisionDuplicate();
  if (application.state !== 'UNDER_REVIEW') {
    throw new DomainException(
      ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
      'The application is not under review and cannot be decided.',
    );
  }
  if (base.application_version !== application.version) {
    throw new DomainException(
      ErrorCode.ADMISSIONS_DECISION_STALE_EVIDENCE,
      'The application changed after it was reviewed; reopen the current packet.',
    );
  }
  const review = await reader.admission_reviews.findFirst({
    where: {
      ...where,
      application_id: scope.applicationId,
      review_state: 'READY_FOR_DECISION',
    },
    select: { id: true },
  });
  if (!review) {
    throw new DomainException(
      ErrorCode.ADMISSIONS_DECISION_REVIEW_REQUIRED,
      'A current review marked ready for decision is required first.',
    );
  }
  return { version: application.version };
}
