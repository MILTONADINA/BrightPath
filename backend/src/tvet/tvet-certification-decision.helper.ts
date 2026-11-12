import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { CertificationDecision } from '../institution-rules/institution-rules-decision.helper';
import type { InstitutionRulesCertificationDecisionResponseDto } from './dto/tvet-certification-decision.dto';

/** Feature 62 FR-007: response and refusal shapes of the certification decision. */

export const CERTIFICATION_ASSESSMENT_SELECT = {
  id: true,
  theory_result: true,
  practical_result: true,
  certification_rule_version_id: true,
  certification_organization_id: true,
  certification_outcome: true,
  certification_result_term: true,
  certification_missing_evidence: true,
  certification_decided_at: true,
  certification_intent_id: true,
  competency_units: { select: { program_id: true } },
} as const;

/** A recorded assessor term becomes evidence; an empty term is absent evidence. */
export const evidenceTerm = (value: string | null) =>
  value === null || value.trim() === '' ? null : { term: value };

export function alreadyDecided(): never {
  throw new DomainException(
    ErrorCode.INSTITUTION_RULE_VERSION_CONFLICT,
    'This assessment already carries a recorded certification decision',
  );
}

export function intentReused(): never {
  throw new DomainException(
    ErrorCode.INSTITUTION_RULE_INTENT_CONFLICT,
    'This intent was already used for a different request',
  );
}

/** Rebuild a stored decision for an idempotent replay. */
export function storedDecision(
  row: {
    certification_outcome: string | null;
    certification_result_term: string | null;
    certification_missing_evidence: unknown;
  },
  rule: {
    id: string;
    regulator_authority_version_id: string;
    accreditor_vocabulary_version_id: string;
  },
): CertificationDecision {
  return {
    outcome: row.certification_outcome as CertificationDecision['outcome'],
    result_term: row.certification_result_term,
    missing_evidence: Array.isArray(row.certification_missing_evidence)
      ? (row.certification_missing_evidence as string[])
      : [],
    certification_rule_version_id: rule.id,
    regulator_authority_version_id: rule.regulator_authority_version_id,
    accreditor_vocabulary_version_id: rule.accreditor_vocabulary_version_id,
  };
}

export function toDecisionResponse(
  assessmentId: string,
  organizationId: string,
  decision: CertificationDecision,
  decidedAt: Date,
  replayed: boolean,
): InstitutionRulesCertificationDecisionResponseDto {
  return {
    assessment_id: assessmentId,
    organization_id: organizationId,
    certification_rule_version_id: decision.certification_rule_version_id,
    regulator_authority_version_id: decision.regulator_authority_version_id,
    accreditor_vocabulary_version_id: decision.accreditor_vocabulary_version_id,
    outcome: decision.outcome,
    result_term: decision.result_term,
    missing_evidence: decision.missing_evidence,
    decided_at: decidedAt.toISOString(),
    replayed,
  };
}
