import { Prisma } from '@prisma/client';
import { parseTvetCompetencyRule } from './tvet-competency-rule-parse';
import type { CompetencyInvalidation } from './tvet-outcome-invalidation.helper';
import {
  producerRefusal,
  validateProducerDecision,
} from './tvet-producer-governance.helper';
import type { CompetencyRulePublication } from './tvet-rule-publication.helper';

export type ProducerFamily =
  'competency_rule_versions' | 'competency_outcome_invalidations';
export type ProducerSubmission =
  | { family: 'competency_rule_versions'; input: CompetencyRulePublication }
  | {
      family: 'competency_outcome_invalidations';
      input: CompetencyInvalidation;
    };
export interface ProducerSubmissionRow {
  id: string;
  family: ProducerFamily;
  author_id: string;
  payload: Prisma.JsonValue;
  request_digest: string;
  decision: 'approve' | 'reject' | null;
  review_id: string | null;
  reviewer_id?: string | null;
  review_reason?: string | null;
  review_evidence_ref?: string | null;
  reviewed_at?: Date | null;
}
export interface ProducerReview {
  intentId: string;
  submissionId: string;
  decision: 'approve' | 'reject';
  reason: string;
  evidenceRef: string;
}
export interface ProducerReviewRow {
  id: string;
  submission_id: string;
  decision: 'approve' | 'reject';
  request_digest: string;
}
function invalid(): never {
  return producerRefusal('PRODUCER.SUBMISSION.INVALID');
}
function text(value: Prisma.JsonValue | undefined): string {
  return typeof value === 'string' && value.trim() ? value : invalid();
}
/** Stored requests have a closed shape; dates cross the persistence boundary as ISO instants. */
export function decodeProducerSubmission(
  family: ProducerFamily,
  payload: Prisma.JsonValue,
): ProducerSubmission {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload))
    invalid();
  const common = {
    intentId: text(payload.intentId),
    authorId: text(payload.authorId),
    reason: text(payload.reason),
    evidenceRef: text(payload.evidenceRef),
    effectiveFrom: new Date(text(payload.effectiveFrom)),
    effectiveUntil:
      payload.effectiveUntil === null
        ? null
        : new Date(text(payload.effectiveUntil)),
  };
  validateProducerDecision(common);
  if (family === 'competency_outcome_invalidations') {
    return {
      family,
      input: {
        ...common,
        outcomeId: text(payload.outcomeId),
        expectedRuleVersionId: text(payload.expectedRuleVersionId),
      },
    };
  }
  if (family !== 'competency_rule_versions') invalid();
  const baseVersion = payload.baseVersion;
  const definition = payload.definition;
  if (
    typeof baseVersion !== 'number' ||
    !Number.isInteger(baseVersion) ||
    baseVersion < 0 ||
    !definition ||
    typeof definition !== 'object' ||
    Array.isArray(definition)
  )
    invalid();
  parseTvetCompetencyRule(common.intentId, baseVersion + 1, definition);
  return {
    family,
    input: {
      ...common,
      programmeId: text(payload.programmeId),
      ruleKey: text(payload.ruleKey),
      baseVersion,
      certificationRuleVersionId: text(payload.certificationRuleVersionId),
      accreditorRef: text(payload.accreditorRef),
      mappingEvidenceRef: text(payload.mappingEvidenceRef),
      definition,
    },
  };
}
