/**
 * Catalogue rows of the governed LMS record routes (feature 67 FR-013.a and
 * FR-013.b: discussion holds and retention plans; feature 69 FR-002.a: offline
 * quiz proof receipts), all DISABLED: listing is not enabling. No row has a
 * boot rule and no release profile or release list names these operations or
 * their requirement ids, so the release admission gate refuses each one until a
 * signed manifest lists it; that is an owner act.
 * release-catalogue.entries.ts carries the same rows, because the build checks
 * evaluate that file alone and cannot follow an import;
 * lms-governed-records.entries.spec.ts keeps the two equal. Literal data only.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

type Shared = Pick<
  CatalogueEntry,
  | 'operation_class'
  | 'artifact_member'
  | 'client_versions'
  | 'scope_kind'
  | 'authentication_class'
  | 'dependencies'
  | 'data_class'
  | 'signals'
  | 'effect_time_revalidation'
>;

const SHARED: Shared = {
  operation_class: 'BUSINESS_HTTP',
  artifact_member: 'backend',
  client_versions: [],
  scope_kind: 'TENANT_SCHOOL_RESOURCE',
  authentication_class: 'USER',
  dependencies: [],
  data_class: 'TENANT_ACADEMIC_RECORD',
  signals: ['operation_gate_denied_total'],
  effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
};

/** Feature 67 FR-013 (holds and plans are its engineering sub-clauses). */
const RETAIN = {
  requirement_id: 'BP-BLUEPRINT-0661-RETAIN-001',
  acceptance_ids: ['BP-BLUEPRINT-0661-RETAIN-AC-001'],
};
/** Feature 69 FR-002 (proof receipts are its engineering sub-clause). */
const QUIZ_PROOF = {
  requirement_id: 'BP-BLUEPRINT-0675-001',
  acceptance_ids: ['BP-BLUEPRINT-0675-AC-001'],
};
/** One route serves the three families: both acceptance ids are carried. */
const SHARED_ROUTE = {
  requirement_id: 'BP-BLUEPRINT-0661-RETAIN-001',
  acceptance_ids: [
    'BP-BLUEPRINT-0661-RETAIN-AC-001',
    'BP-BLUEPRINT-0675-AC-001',
  ],
};

const BASE = 'POST /api/v1/lms/governed';
const READ = 'GET /api/v1/lms/governed/:family';

const draft = (
  id: string,
  path: string,
  purpose: string,
  requirement: typeof RETAIN,
): CatalogueEntry => ({
  ...SHARED,
  ...requirement,
  catalogue_operation_id: id,
  binding: `${BASE}/${path}/drafts`,
  effect_class: 'ZERO_OR_ONE',
  idempotency: 'INTENT_ID',
  gates: [
    'supabase-session',
    'school-actor-scope',
    'intent-idempotency',
    'tenant-school-predicate',
    'manifest-admission',
  ],
  audit_policy: 'append-only-record-and-audit-fact',
  recovery_path:
    'intent replay returns the first draft; a stale base version is refused',
  purpose,
  resource_scope:
    'one record chain at the resolved school of the session tenant',
  duty_separation: 'a draft has no effect; another named person publishes it',
  projection: 'the governed record view fields only',
  semantic_digest: `sem.v1:${id}`,
});

const read = (id: string, path: string, purpose: string): CatalogueEntry => ({
  ...SHARED,
  ...SHARED_ROUTE,
  catalogue_operation_id: id,
  binding: `${READ}/${path}`,
  effect_class: 'NONE',
  idempotency: 'NONE',
  gates: [
    'supabase-session',
    'school-actor-scope',
    'school-named-approver',
    'read-only',
    'tenant-school-predicate',
    'manifest-admission',
  ],
  audit_policy: 'denial-audited-no-payload',
  recovery_path: 'stateless read; no effect to replay',
  purpose,
  resource_scope:
    'one record chain at the resolved school of the session tenant',
  duty_separation: 'only the person the school named for the family',
  projection: 'the governed record view fields only',
  semantic_digest: `sem.v1:${id}`,
});

export const LMS_GOVERNED_RECORD_CATALOGUE_ENTRIES: readonly CatalogueEntry[] =
  [
    draft(
      'lms.discussion.hold.draft',
      'discussion-holds',
      'draft the placing or release of one discussion hold',
      RETAIN,
    ),
    draft(
      'lms.discussion.retention_plan.draft',
      'discussion-retention',
      'draft one discussion retention plan version and its items',
      RETAIN,
    ),
    draft(
      'lms.offline.quiz.proof.draft',
      'offline-quiz-proofs',
      'draft one offline quiz proof receipt or its withdrawal',
      QUIZ_PROOF,
    ),
    {
      ...SHARED,
      ...SHARED_ROUTE,
      catalogue_operation_id: 'lms.governed.record.publish',
      binding: `${BASE}/:family/drafts/:draftId/publication`,
      effect_class: 'ZERO_OR_ONE',
      idempotency: 'INTENT_ID',
      gates: [
        'supabase-session',
        'school-actor-scope',
        'school-named-approver',
        'intent-idempotency',
        'tenant-school-predicate',
        'manifest-admission',
      ],
      audit_policy: 'append-only-record-and-audit-fact',
      recovery_path:
        'intent replay returns the first publication; a second publication of the draft is refused',
      purpose: 'publish one drafted hold, retention plan or proof receipt',
      resource_scope:
        'one draft (path id) at the resolved school of the session tenant',
      duty_separation:
        'the publisher is named for the family and is not the drafter',
      projection: 'the governed record view fields only',
      semantic_digest: 'sem.v1:lms.governed.record.publish',
    },
    read(
      'lms.governed.draft.read',
      'drafts/:draftId',
      'read one draft awaiting publication',
    ),
    read(
      'lms.governed.current.read',
      'chains/:chainId/current',
      'read the published record in force for one chain',
    ),
    read(
      'lms.governed.versions.list',
      'chains/:chainId/versions',
      'list the published versions of one chain',
    ),
    read(
      'lms.governed.version.read',
      'chains/:chainId/versions/:version',
      'read one published version of one chain',
    ),
  ];
