import { Prisma } from '@prisma/client';
import { tvetRuleFixture } from './tvet-competency-fixtures.spec-helper';
import { producerDigest } from './tvet-producer-governance.helper';
import {
  producerContext,
  producerDecision,
  producerFixture,
} from './tvet-producer.spec-helper';
import { decodeProducerSubmission } from './tvet-producer-submission.types';
import type {
  ProducerSubmission,
  ProducerSubmissionRow,
} from './tvet-producer-submission.types';

export function submissionInput(
  family: ProducerSubmission['family'],
): ProducerSubmission {
  // The fixtures cover the two families of feature 91 FR-017 to FR-021.
  if (
    family !== 'competency_rule_versions' &&
    family !== 'competency_outcome_invalidations'
  )
    throw new Error(`no fixture for ${family}`);
  const common = producerDecision();
  return family === 'competency_rule_versions'
    ? {
        family,
        input: {
          ...common,
          programmeId: '10000000-0000-4000-8000-000000000006',
          ruleKey: 'rule-1',
          baseVersion: 0,
          certificationRuleVersionId: '10000000-0000-4000-8000-000000000007',
          accreditorRef: 'authority-1',
          mappingEvidenceRef: 'mapping-1',
          definition: JSON.parse(
            JSON.stringify(tvetRuleFixture()),
          ) as Prisma.InputJsonObject,
        },
      }
    : {
        family,
        input: {
          ...common,
          outcomeId: '10000000-0000-4000-8000-000000000020',
          expectedRuleVersionId: '10000000-0000-4000-8000-000000000021',
        },
      };
}
export function submissionRow(
  submission: ProducerSubmission,
): ProducerSubmissionRow {
  return {
    id: submission.input.intentId,
    family: submission.family,
    author_id: submission.input.authorId,
    payload: JSON.parse(JSON.stringify(submission.input)) as Prisma.JsonValue,
    request_digest: producerDigest(
      { ...producerContext, actorId: submission.input.authorId },
      decodeProducerSubmission(
        submission.family,
        JSON.parse(JSON.stringify(submission.input)) as Prisma.JsonValue,
      ),
    ),
    decision: null,
    review_id: null,
  };
}
export function reviewFixture(submission: ProducerSubmission) {
  const f = producerFixture();
  const row = submissionRow(submission);
  f.query.mockImplementation((sql: Prisma.Sql) => {
    if (sql.text.includes('FROM public.tvet_producer_submissions s'))
      return Promise.resolve([row]);
    if (sql.text.includes('FROM public.tvet_producer_reviews'))
      return Promise.resolve([]);
    if (sql.text.includes('INSERT INTO public.tvet_producer_reviews'))
      return Promise.resolve([
        {
          id: sql.values[0],
          submission_id: row.id,
          decision: sql.values[5],
          request_digest: sql.values[8],
        },
      ]);
    if (sql.text.includes('FROM public.certification_rule_versions'))
      return Promise.resolve([{ id: 'source-1', created_by: row.author_id }]);
    if (sql.text.includes('INSERT INTO public.competency_rule_versions'))
      return Promise.resolve([{ id: row.id, version_no: 1, definition: {} }]);
    if (sql.text.includes('FROM public.competency_component_outcomes'))
      return Promise.resolve([
        {
          student_id: 'learner-1',
          rule_version_id:
            submission.family === 'competency_outcome_invalidations'
              ? submission.input.expectedRuleVersionId
              : '',
          author_id: row.author_id,
          subject_id: null,
        },
      ]);
    return Promise.resolve([]);
  });
  return { ...f, row };
}
