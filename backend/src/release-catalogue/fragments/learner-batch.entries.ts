/**
 * Release-catalogue entries of the learner roster batch routes (the list and
 * options reads are catalogued elsewhere). A catalogue entry grants nothing: a
 * release runtime serves an id only when its signed authority names it.
 *
 * The release-catalogue build check evaluates release-catalogue.entries.ts as
 * text and refuses a runtime import, so that file carries a literal copy of
 * the block below; the spec beside this file holds the two equal.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

const BACKEND_ARTIFACT_MEMBER = 'backend';
const DENIAL_SIGNAL = 'operation_gate_denied_total';

// ---------------------------------------------------------------- copied block
// PENDING REGISTRATION (ledger BM-296): each its own id, on no release list.
function learnerBatchEntry(
  id: string,
  binding: string,
  family: string,
  writes: boolean,
  words: Pick<CatalogueEntry, 'purpose' | 'recovery_path' | 'duty_separation'>,
): CatalogueEntry {
  return {
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding,
    client_versions: [],
    requirement_id: `BP-ENROLMENT-BATCH-${family}-001`,
    acceptance_ids: [`BP-ENROLMENT-BATCH-${family}-AC-001`],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: writes ? 'ZERO_OR_ONE' : 'NONE',
    idempotency: writes ? 'INTENT_ID' : 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      ...(writes ? ['intent-idempotency'] : []),
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    resource_scope:
      'batches of the one school where the caller holds the batch capability, inside the session tenant',
    projection: 'the batch, its row results and their ids',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${id}`,
    ...words,
  };
}

export const LEARNER_BATCH_CATALOGUE_ENTRIES: readonly CatalogueEntry[] = [
  learnerBatchEntry(
    'enrolment.batch.create',
    'POST /api/v1/enrollments/batches',
    'CREATE',
    true,
    {
      purpose: 'record one learner roster batch and its checked rows',
      recovery_path:
        'a repeat of the key with the same rows returns the stored batch; other rows answer a conflict',
      duty_separation: 'no enrolment is written until the commit operation',
    },
  ),
  learnerBatchEntry(
    'enrolment.batch.commit',
    'POST /api/v1/enrollments/batches/:batchId/commit',
    'COMMIT',
    true,
    {
      purpose: 'write the accepted rows of one checked batch',
      recovery_path:
        'the same intent returns the same outcome; an uncertain one is read back on the batch',
      duty_separation: 'creating and committing are separate operations',
    },
  ),
  learnerBatchEntry(
    'enrolment.batch.cancel',
    'POST /api/v1/enrollments/batches/:batchId/cancel',
    'CANCEL',
    true,
    {
      purpose: 'cancel one batch that has not committed',
      recovery_path: 'the same intent returns the same cancelled batch',
      duty_separation: 'cancelling writes no enrolment',
    },
  ),
  learnerBatchEntry(
    'enrolment.batch.item.supersede',
    'POST /api/v1/enrollments/batches/:batchId/items/:itemIndex/supersede',
    'ITEM-SUPERSEDE',
    true,
    {
      purpose: 'replace one row of a batch with a corrected row',
      recovery_path: 'the same intent returns the same replacement',
      duty_separation: 'the replaced row is kept',
    },
  ),
  learnerBatchEntry(
    'enrolment.batch.read',
    'GET /api/v1/enrollments/batches/:batchId',
    'READ',
    false,
    {
      purpose: 'read one batch and its counts',
      recovery_path: 'stateless read; no effect to replay',
      duty_separation: 'read-only',
    },
  ),
  learnerBatchEntry(
    'enrolment.batch.item.list',
    'GET /api/v1/enrollments/batches/:batchId/items',
    'ITEM-LIST',
    false,
    {
      purpose: 'read the checked rows of one batch',
      recovery_path: 'stateless read; no effect to replay',
      duty_separation: 'read-only',
    },
  ),
];
// ------------------------------------------------------------ end copied block
