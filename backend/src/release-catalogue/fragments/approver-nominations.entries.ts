/**
 * Catalogue rows of the three approver naming routes (feature-30 FR-039), all
 * DISABLED: listing is not enabling. No row has a boot rule and no release
 * profile names these operations, so the release admission gate refuses each
 * one until a signed manifest lists it; that is an owner act.
 * release-catalogue.entries.ts carries the same rows, because the build checks
 * evaluate that file alone and cannot follow an import;
 * approver-nominations.entries.spec.ts keeps the two equal. Literal data only.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

type Shared = Pick<
  CatalogueEntry,
  | 'operation_class'
  | 'artifact_member'
  | 'client_versions'
  | 'requirement_id'
  | 'acceptance_ids'
  | 'scope_kind'
  | 'authentication_class'
  | 'dependencies'
  | 'data_class'
  | 'signals'
  | 'effect_time_revalidation'
>;

// PENDING REGISTRATION (ledger BM-139): the act's own id. Not BP-GRANT-ISSUE-001
// or -REVOKE-: those are on list A and would join the first release.
const SHARED: Shared = {
  operation_class: 'BUSINESS_HTTP',
  artifact_member: 'backend',
  client_versions: [],
  requirement_id: 'BP-NAMED-CAPABILITY-001',
  acceptance_ids: ['BP-NAMED-CAPABILITY-AC-001'],
  scope_kind: 'TENANT_SCHOOL_RESOURCE',
  authentication_class: 'USER',
  // None: ending a nomination stays admissible when naming is not.
  dependencies: [],
  data_class: 'TENANT_IDENTITY_ACCESS_RECORD',
  signals: ['operation_gate_denied_total'],
  effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
};

const WRITE_GATES = [
  'supabase-session',
  'recent-reauth',
  'throttle-grant-write',
  'school-administrator-authority',
  'intent-idempotency',
  'tenant-school-predicate',
  'manifest-admission',
];

export const APPROVER_NOMINATION_CATALOGUE_ENTRIES: readonly CatalogueEntry[] =
  [
    {
      ...SHARED,
      catalogue_operation_id: 'access.named_approver.read',
      binding: 'GET /api/v1/access/schools/:organizationId/approvers',
      effect_class: 'NONE',
      idempotency: 'NONE',
      gates: [
        'supabase-session',
        'school-administrator-authority',
        'read-only',
        'tenant-school-predicate',
        'manifest-admission',
      ],
      audit_policy: 'denial-audited-no-payload',
      recovery_path: 'stateless read; no effect to replay',
      purpose: 'list the approvers one school has named, ended ones included',
      resource_scope:
        'the nominations of one leaf school of the session tenant',
      duty_separation: 'only a current school administrator of that school',
      projection: 'the declared nomination page fields only',
      semantic_digest: 'sem.v1:access.named_approver.read',
    },
    {
      ...SHARED,
      catalogue_operation_id: 'access.named_approver.issue',
      binding: 'POST /api/v1/access/schools/:organizationId/approvers',
      effect_class: 'ZERO_OR_ONE',
      idempotency: 'INTENT_ID',
      gates: WRITE_GATES,
      audit_policy: 'append-only-grant-event-and-audit-fact',
      recovery_path:
        'intent replay returns the first nomination; a second live one is a typed conflict',
      purpose: 'name one person to approve one family at one leaf school',
      resource_scope: 'one nomination at the session leaf school',
      duty_separation:
        'nobody names themselves; a forbidden duty pair refuses the naming',
      projection: 'the declared nomination fields only',
      semantic_digest: 'sem.v1:access.named_approver.issue',
    },
    {
      ...SHARED,
      catalogue_operation_id: 'access.named_approver.withdraw',
      binding:
        'POST /api/v1/access/schools/:organizationId/approvers/:id/withdrawals',
      effect_class: 'ZERO_OR_ONE',
      idempotency: 'INTENT_ID',
      gates: WRITE_GATES,
      audit_policy: 'append-only-revocation-event-and-audit-fact',
      recovery_path:
        'intent replay returns the recorded withdrawal; the nomination row stays',
      purpose: 'end one nomination by appending its withdrawal',
      resource_scope: 'one nomination (path id) at the session leaf school',
      duty_separation: 'nobody withdraws their own nomination',
      projection: 'the declared nomination fields only',
      semantic_digest: 'sem.v1:access.named_approver.withdraw',
    },
  ];
