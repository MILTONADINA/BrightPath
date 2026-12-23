import { Prisma } from '@prisma/client';
import type { AssessorQualificationChange } from './tvet-assessor-qualification.helper';
import { parseTvetCompetencyRule } from './tvet-competency-rule-parse';
import type { PlacementRecordPublication } from './tvet-placement-record.helper';
import type { CompetencyInvalidation } from './tvet-outcome-invalidation.helper';
import {
  producerRefusal,
  validateProducerDecision,
} from './tvet-producer-governance.helper';
import type { CompetencyRulePublication } from './tvet-rule-publication.helper';

export type ProducerFamily =
  | 'competency_rule_versions'
  | 'competency_outcome_invalidations'
  | 'competency_assessor_qualifications'
  | 'placement_records';
export type ProducerSubmission =
  | { family: 'competency_rule_versions'; input: CompetencyRulePublication }
  | {
      family: 'competency_assessor_qualifications';
      input: AssessorQualificationChange;
    }
  | { family: 'placement_records'; input: PlacementRecordPublication }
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
function flag(value: Prisma.JsonValue | undefined): boolean {
  return typeof value === 'boolean' ? value : invalid();
}
function count(value: Prisma.JsonValue | undefined): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
    ? value
    : invalid();
}
type Common = ReturnType<typeof commonDecision>;
function commonDecision(payload: Prisma.JsonObject) {
  return {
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
}
/** Every target and value is the request's own; nothing is defaulted. */
function qualification(
  common: Common,
  payload: Prisma.JsonObject,
): AssessorQualificationChange {
  if (payload.action === 'withdraw') {
    if (common.effectiveUntil !== null) invalid();
    return {
      ...common,
      action: 'withdraw',
      qualificationId: text(payload.qualificationId),
    };
  }
  if (payload.action !== 'grant') invalid();
  const ruleVersionId =
    payload.ruleVersionId === null ? null : text(payload.ruleVersionId);
  const unitKey = payload.unitKey === null ? null : text(payload.unitKey);
  if (ruleVersionId === null && unitKey === null) invalid();
  return {
    ...common,
    action: 'grant',
    staffId: text(payload.staffId),
    ruleVersionId,
    unitKey,
    external: flag(payload.external),
  };
}
/** The keys a stored request may hold, over all four families (FR-008). */
export const TVET_SUBMISSION_KEYS = [
  'accreditorRef',
  'action',
  'attachmentId',
  'authorId',
  'baseVersion',
  'certificationRuleVersionId',
  'definition',
  'effectiveFrom',
  'effectiveUntil',
  'evidenceRef',
  'expectedRuleVersionId',
  'external',
  'intentId',
  'mappingEvidenceRef',
  'outcomeId',
  'partnerId',
  'programmeId',
  'qualificationId',
  'reason',
  'ruleKey',
  'ruleVersionId',
  'staffId',
  'unitKey',
  'withdrawn',
] as const;

/** Stored requests have a closed shape; dates cross the persistence boundary as ISO instants. */
export function decodeProducerSubmission(
  family: ProducerFamily,
  payload: Prisma.JsonValue,
): ProducerSubmission {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload))
    invalid();
  const common = commonDecision(payload);
  validateProducerDecision(common);
  if (family === 'competency_assessor_qualifications')
    return { family, input: qualification(common, payload) };
  if (family === 'placement_records')
    return {
      family,
      input: {
        ...common,
        attachmentId: text(payload.attachmentId),
        partnerId: text(payload.partnerId),
        baseVersion: count(payload.baseVersion),
        withdrawn: flag(payload.withdrawn),
      },
    };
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
