/**
 * The stored shape of a producer request (feature 14 FR-008). An id, a state,
 * the concurrency base and the effective window are typed columns, never JSON
 * keys; the payload keeps the request's texts and the rule definition.
 */
import type { Prisma } from '@prisma/client';
import {
  producerDigest,
  producerRefusal,
  type ProducerContext,
} from './tvet-producer-governance.helper';
import type {
  ProducerSubmission,
  ProducerSubmissionRow,
} from './tvet-producer-submission.types';

export const TVET_SUBMISSION_KEYS = [
  'accreditorRef',
  'definition',
  'evidenceRef',
  'mappingEvidenceRef',
  'reason',
] as const;

/** Request key to typed column; `intentId` and `authorId` are id and author_id. */
const COLUMNS = [
  ['action', 'action'],
  ['attachmentId', 'attachment_id'],
  ['baseVersion', 'base_version'],
  ['certificationRuleVersionId', 'certification_rule_version_id'],
  ['effectiveFrom', 'effective_from'],
  ['effectiveUntil', 'effective_until'],
  ['expectedRuleVersionId', 'expected_rule_version_id'],
  ['external', 'external'],
  ['outcomeId', 'outcome_id'],
  ['partnerId', 'partner_id'],
  ['programmeId', 'programme_id'],
  ['qualificationId', 'qualification_id'],
  ['ruleKey', 'rule_key'],
  ['ruleVersionId', 'rule_version_id'],
  ['staffId', 'staff_id'],
  ['unitKey', 'unit_key'],
  ['withdrawn', 'withdrawn'],
] as const;

export type SubmissionColumn = (typeof COLUMNS)[number][1];
export type SubmissionColumns = Partial<
  Record<SubmissionColumn, string | number | boolean | Date | null>
>;

const DECLARED: ReadonlySet<string> = new Set(TVET_SUBMISSION_KEYS);

/** What one request writes: the typed columns and the remaining JSON. */
export function storedSubmission(submission: ProducerSubmission) {
  const input = JSON.parse(JSON.stringify(submission.input)) as Record<
    string,
    Prisma.JsonValue
  >;
  const columns: SubmissionColumns = {};
  for (const [key, column] of COLUMNS) {
    const value = input[key] ?? null;
    columns[column] = value as string | number | boolean | null;
    delete input[key];
  }
  delete input.intentId;
  delete input.authorId;
  if (Object.keys(input).some((key) => !DECLARED.has(key)))
    producerRefusal('PRODUCER.SUBMISSION.INVALID');
  return { columns, payload: input };
}

/** A stored row with its request put back together, typed columns removed. */
export function recomposedRow(
  row: ProducerSubmissionRow & SubmissionColumns,
): ProducerSubmissionRow {
  const rest: ProducerSubmissionRow & SubmissionColumns = { ...row };
  for (const [, column] of COLUMNS) delete rest[column];
  const { payload } = row;
  if (!payload || typeof payload !== 'object' || Array.isArray(payload))
    return rest;
  const whole: Record<string, Prisma.JsonValue | undefined> = {
    ...payload,
    intentId: row.id,
    authorId: row.author_id,
  };
  for (const [key, column] of COLUMNS) {
    const value = row[column];
    if (value !== null && value !== undefined)
      whole[key] = value instanceof Date ? value.toISOString() : value;
  }
  // The driver may hand an instant over as text: one spelling for the digest.
  for (const key of ['effectiveFrom', 'effectiveUntil']) {
    const instant = whole[key];
    // An unreadable instant is left for the decoder to refuse.
    if (typeof instant === 'string' && Number.isFinite(Date.parse(instant)))
      whole[key] = new Date(instant).toISOString();
  }
  // No end column is the request's own "no end".
  if (row.effective_from) whole.effectiveUntil ??= null;
  // A grant names a rule version, a unit or both: the other one is null.
  if (
    row.family === 'competency_assessor_qualifications' &&
    whole.action === 'grant'
  ) {
    whole.ruleVersionId ??= null;
    whole.unitKey ??= null;
  }
  return { ...rest, payload: whole as Prisma.JsonObject };
}

/**
 * The recomposed request must be the one its author submitted: the digest was
 * taken over the whole request before it was split into columns.
 */
export function assertSubmittedRequest(
  ctx: ProducerContext,
  row: ProducerSubmissionRow,
  stored: ProducerSubmission,
): void {
  const author = {
    tenantId: ctx.tenantId,
    organizationId: ctx.organizationId,
    actorId: row.author_id,
  };
  if (producerDigest(author, stored) !== row.request_digest)
    producerRefusal('PRODUCER.SUBMISSION.INVALID');
}
