/**
 * B1231: catalogue rows of the calls of /admin/role-grants that had none.
 * PENDING REGISTRATION (ledger BM-242): each row cites its own new requirement
 * id, is on no release list and has no boot rule, so a release-restricted
 * runtime refuses every one.
 * release-catalogue.entries.ts carries the same rows, because the build checks
 * evaluate that file alone; school-access-screen.entries.spec.ts keeps the two
 * equal. Literal data only.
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
  | 'audit_policy'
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
  data_class: 'TENANT_IDENTITY_ACCESS_RECORD',
  audit_policy: 'denial-audited-no-payload',
  signals: ['operation_gate_denied_total'],
  effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
};

export const SCHOOL_ACCESS_SCREEN_CATALOGUE_ENTRIES: readonly CatalogueEntry[] =
  [
    {
      ...SHARED,
      catalogue_operation_id: 'access.role_grant.list',
      binding: 'GET /api/v1/access/role-grants',
      requirement_id: 'BP-ROLE-GRANT-LIST-001',
      acceptance_ids: ['BP-ROLE-GRANT-LIST-AC-001'],
      effect_class: 'NONE',
      idempotency: 'NONE',
      gates: [
        'supabase-session',
        'grantor-authority',
        'read-only',
        'tenant-school-predicate',
        'manifest-admission',
      ],
      recovery_path: 'stateless read; no effect to replay',
      purpose: 'list the school role grants the caller may administer',
      resource_scope:
        'school role grants of the leaf schools the caller administers, pages of at most 100',
      duty_separation: 'a read; issue and revocation are separate operations',
      projection: 'the declared grant list fields only',
      semantic_digest: 'sem.v1:access.role_grant.list',
    },
    {
      ...SHARED,
      catalogue_operation_id: 'access.role_grant.candidate.list',
      binding: 'GET /api/v1/access/role-grants/candidates',
      requirement_id: 'BP-ROLE-GRANT-CANDIDATE-READ-001',
      acceptance_ids: ['BP-ROLE-GRANT-CANDIDATE-READ-AC-001'],
      effect_class: 'NONE',
      idempotency: 'NONE',
      gates: [
        'supabase-session',
        'grantor-authority',
        'read-only',
        'tenant-school-predicate',
        'manifest-admission',
      ],
      recovery_path: 'stateless read; no effect to replay',
      purpose: 'list the people an administrator chooses from by name',
      resource_scope:
        'active people of the session tenant, for a school the caller administers, pages of at most 100',
      duty_separation: 'listing a person grants nothing',
      projection: 'person id and display name only',
      semantic_digest: 'sem.v1:access.role_grant.candidate.list',
    },
    {
      ...SHARED,
      catalogue_operation_id: 'access.person_session.end_all',
      binding: 'POST /api/v1/security/sessions/:userId/revoke-all',
      requirement_id: 'BP-PERSON-SESSION-END-001',
      acceptance_ids: ['BP-PERSON-SESSION-END-AC-001'],
      effect_class: 'ZERO_OR_ONE',
      idempotency: 'INTENT_ID',
      gates: [
        'supabase-session',
        'school-capability',
        'tenant-school-predicate',
        'intent-idempotency',
        'manifest-admission',
      ],
      recovery_path:
        'intent replay returns the first answer; ending ended sessions changes nothing',
      purpose: 'end every active session of one person of the school',
      resource_scope:
        'one person of a school the caller administers inside the session tenant',
      duty_separation: 'the account, grants and records are unchanged',
      projection: 'the count of ended sessions only',
      semantic_digest: 'sem.v1:access.person_session.end_all',
    },
  ];
