import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import type {
  LearnerMembershipCorrectionDto,
  LearnerMembershipDecisionDto,
} from './dto/learner-membership.dto';

/** Stable digest of the effect-defining decision content (FR-003). */
export function decisionRequestDigest(
  organizationId: string,
  dto: LearnerMembershipDecisionDto,
): string {
  return idempotencyFingerprint('progression-decision-record', {
    organization_id: organizationId,
    kind: dto.kind,
    learner_id: dto.learner_id,
    source_membership_id: dto.source_membership_id,
    policy_version_id: dto.policy_version_id,
    evidence: dto.evidence,
    reason: dto.reason,
    effective_from: dto.effective_from,
    target_cohort_id: dto.target_cohort_id ?? null,
    notice_ref: dto.notice_ref,
    appeal_ref: dto.appeal_ref,
    apply_mode: dto.apply_mode,
  });
}

export function correctionRequestDigest(
  organizationId: string,
  decisionId: string,
  dto: LearnerMembershipCorrectionDto,
): string {
  return idempotencyFingerprint('progression-decision-correct', {
    organization_id: organizationId,
    decision_id: decisionId,
    kind: dto.kind,
    outcome: dto.outcome,
    reason: dto.reason,
    replacement_decision_id: dto.replacement_decision_id ?? null,
  });
}

/** Decision status after recording, from evidence completeness and apply mode. */
export function decisionStatusFor(
  kind: string,
  gaps: readonly string[],
  applyMode: string,
): 'effective' | 'approved' | 'pending_prerequisites' {
  if (gaps.length > 0 && kind === 'graduate') return 'pending_prerequisites';
  return applyMode === 'batch' ? 'approved' : 'effective';
}

export interface DecisionRow {
  id: string;
  organization_id: string;
  learner_id: string;
  kind: string;
  status: string;
  policy_version_id: string;
  evidence_snapshot_ref: string;
  effective_from: Date;
  target_cohort_id: string | null;
  source_membership_id: string | null;
  result_membership_id: string | null;
  notice_ref: string;
  appeal_ref: string;
  reason: string;
  decided_by: string;
  intent_id: string;
  created_at: Date;
}

/**
 * Projection of a decision. The reason is restricted: it is returned only when
 * `includeReason` is true (decider, appeal reviewer or reasons reader).
 */
export function decisionView(row: DecisionRow, includeReason: boolean) {
  return {
    id: row.id,
    learner_id: row.learner_id,
    kind: row.kind,
    status: row.status,
    policy_version_id: row.policy_version_id,
    evidence_snapshot_ref: row.evidence_snapshot_ref,
    effective_from: row.effective_from.toISOString().slice(0, 10),
    target_cohort_id: row.target_cohort_id,
    source_membership_id: row.source_membership_id,
    effect_id: row.result_membership_id,
    notice_ref: row.notice_ref,
    appeal_ref: row.appeal_ref,
    reason: includeReason ? row.reason : null,
    intent_id: row.intent_id,
    created_at: row.created_at.toISOString(),
  };
}

export const DECISION_SELECT = {
  id: true,
  organization_id: true,
  learner_id: true,
  kind: true,
  status: true,
  policy_version_id: true,
  evidence_snapshot_ref: true,
  effective_from: true,
  target_cohort_id: true,
  source_membership_id: true,
  result_membership_id: true,
  notice_ref: true,
  appeal_ref: true,
  reason: true,
  decided_by: true,
  intent_id: true,
  request_digest: true,
  created_at: true,
} as const;
