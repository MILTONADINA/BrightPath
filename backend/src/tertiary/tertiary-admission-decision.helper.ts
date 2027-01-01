import { beforeEffect } from './tertiary-authority.helper';
import type { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { TertiaryRecordDecisionDto } from './dto/tertiary-admission.dto';
import {
  admissionDecisionAllowed,
  reviewerConflict,
  type AdmissionOutcome,
} from './tertiary-admission-rules.helper';
import { caseEvidence } from './tertiary-case.helper';
import { auditTertiaryRefusal } from './tertiary-db.helper';
import type { TertiaryCtx } from './tertiary-scope.helper';

const RESOURCE = 'tertiary_admission_decision';

/**
 * Apply the pure admission verdict: a conflicted reviewer, a score-only
 * decision or a decision over evidence the case does not hold is refused and
 * the refusal audited by code. An offer or waitlist place over unusable
 * evidence is refused and retained as a reasoned request for evidence (FR-003).
 */
export async function resolveDecisionOutcome(
  audit: Pick<AuditService, 'logAwait'>,
  ctx: TertiaryCtx,
  found: {
    applicant_user_id: string | null;
    declared_conflict_user_ids: string[];
    evidence_status: string;
    evidence: unknown;
  },
  dto: TertiaryRecordDecisionDto,
  equivalencyOutcome: string | null,
): Promise<{ outcome: AdmissionOutcome; reason: string }> {
  const verdict = admissionDecisionAllowed(
    {
      outcome: dto.outcome,
      reason: dto.reason,
      reviewedEvidenceIds: dto.reviewed_evidence_ids,
      assessmentScore: dto.assessment_score,
    },
    { conflict: reviewerConflict(found, ctx.actorId) },
    {
      evidenceStatus: found.evidence_status,
      evidence: caseEvidence(found),
      equivalencyOutcome,
    },
  );
  if (verdict.ok) return { outcome: dto.outcome, reason: dto.reason };
  if (verdict.code === 'conflict') {
    await auditTertiaryRefusal(audit, ctx, RESOURCE, 'conflict_of_interest');
    throw beforeEffect(
      new DomainException(
        ErrorCode.TERTIARY_CONFLICT_OF_INTEREST,
        'This reviewer is conflicted for this application; it must be reassigned',
      ),
    );
  }
  if (verdict.code === 'score_only') {
    await auditTertiaryRefusal(audit, ctx, RESOURCE, 'score_only');
    throw beforeEffect(
      new DomainException(
        ErrorCode.TERTIARY_SCORE_ONLY_REFUSED,
        'A score alone cannot admit, reject or place an applicant',
      ),
    );
  }
  if (!verdict.convertTo) {
    await auditTertiaryRefusal(audit, ctx, RESOURCE, 'evidence_invalid');
    throw beforeEffect(
      new DomainException(
        ErrorCode.TERTIARY_EVIDENCE_INVALID,
        'The decision must rest on evidence held by this application',
      ),
    );
  }
  return {
    outcome: verdict.convertTo,
    reason:
      `Requested outcome ${dto.outcome} refused: evidence not usable. ${dto.reason}`.slice(
        0,
        2000,
      ),
  };
}
export function decisionView(row: {
  id: string;
  case_id: string;
  base_version: number;
  outcome: string;
  notice_ref: string;
  appeal_until: Date;
  offer_expires_at: Date | null;
}) {
  return {
    id: row.id,
    case_id: row.case_id,
    base_version: row.base_version,
    outcome: row.outcome,
    notice_ref: row.notice_ref,
    appeal_until: row.appeal_until.toISOString(),
    offer_expires_at: row.offer_expires_at?.toISOString() ?? null,
  };
}
