/**
 * Catalogue rows of the two school capability routes (feature-30 FR-086), both
 * DISABLED: listing is not enabling. No row has a boot rule and no release
 * profile names these operations, so the release admission gate refuses each
 * one until a signed manifest lists it; that is an owner act.
 * release-catalogue.entries.ts carries the same rows, because the build checks
 * evaluate that file alone and cannot follow an import;
 * school-capability-grants.entries.spec.ts keeps the two equal. Literal data
 * only.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

type Shared = Omit<
  CatalogueEntry,
  | 'catalogue_operation_id'
  | 'binding'
  | 'recovery_path'
  | 'purpose'
  | 'resource_scope'
  | 'duty_separation'
  | 'audit_policy'
  | 'semantic_digest'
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
  // None: ending a grant stays admissible when granting is not.
  dependencies: [],
  data_class: 'TENANT_IDENTITY_ACCESS_RECORD',
  signals: ['operation_gate_denied_total'],
  effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
  effect_class: 'ZERO_OR_ONE',
  idempotency: 'INTENT_ID',
  gates: [
    'supabase-session',
    'recent-reauth',
    'throttle-grant-write',
    'school-administrator-authority',
    'intent-idempotency',
    'tenant-school-predicate',
    'manifest-admission',
  ],
  projection: 'the declared grant fields only',
};

export const SCHOOL_CAPABILITY_GRANT_CATALOGUE_ENTRIES: readonly CatalogueEntry[] =
  [
    {
      ...SHARED,
      catalogue_operation_id: 'access.school_capability.issue',
      binding: 'POST /api/v1/access/schools/:organizationId/capabilities',
      audit_policy: 'append-only-grant-event-and-audit-fact',
      recovery_path:
        'intent replay returns the first grant; a second live one is a typed conflict',
      purpose: 'grant one named capability to one person at one leaf school',
      resource_scope: 'one grant at the session leaf school',
      duty_separation:
        'nobody grants to themselves; a forbidden duty pair refuses the grant',
      semantic_digest: 'sem.v1:access.school_capability.issue',
    },
    {
      ...SHARED,
      catalogue_operation_id: 'access.school_capability.withdraw',
      binding:
        'POST /api/v1/access/schools/:organizationId/capabilities/:id/withdrawals',
      audit_policy: 'append-only-revocation-event-and-audit-fact',
      recovery_path:
        'intent replay returns the recorded withdrawal; the grant row stays',
      purpose: 'end one capability grant by appending its withdrawal',
      resource_scope: 'one grant (path id) at the session leaf school',
      duty_separation: 'nobody withdraws their own grant',
      semantic_digest: 'sem.v1:access.school_capability.withdraw',
    },
  ];
