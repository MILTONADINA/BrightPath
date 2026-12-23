/**
 * The catalogue fragment for a school naming its own approvers (feature 30
 * FR-030, FR-032). release-catalogue.entries.ts holds a literal copy (it may
 * contain no runtime import), and release-catalogue-approver-nominations.spec.ts
 * holds the two equal. Listing is not enabling: a binding is served only when
 * the active manifest admits its exact operation id.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

export const APPROVER_NOMINATION_ENTRIES: readonly CatalogueEntry[] = [
  {
    catalogue_operation_id: 'access.named_approver.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'GET /api/v1/access/schools/:organizationId/approvers',
    client_versions: [],
    requirement_id: 'BP-GRANT-ISSUE-001',
    acceptance_ids: [
      'BP-GRANT-ISSUE-AC-001',
      'BP-BLUEPRINT-0045-R01-AC-001',
      'BP-BLUEPRINT-0131-R01-AC-001',
      'BP-BLUEPRINT-0132-R01-AC-001',
      'BP-BLUEPRINT-0133-R01-AC-001',
      'BP-BLUEPRINT-0220-R01-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_IDENTITY_ACCESS_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-administrator-grant',
      'read-only',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read after session or grant refresh',
    purpose:
      'list the approvers one leaf school has named, ended ones included',
    resource_scope:
      'the nominations of the leaf school in the path inside the caller tenant',
    duty_separation:
      'read-only; only a current school administrator of that school, not impersonated',
    projection:
      'the nomination, its state at the database time and any withdrawal reason; keyset-paged, 100 at most',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:access.named_approver.read',
  },
  {
    catalogue_operation_id: 'access.named_approver.issue',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'POST /api/v1/access/schools/:organizationId/approvers',
    client_versions: [],
    requirement_id: 'BP-GRANT-ISSUE-001',
    acceptance_ids: [
      'BP-GRANT-ISSUE-AC-001',
      'BP-BLUEPRINT-0045-R01-AC-001',
      'BP-BLUEPRINT-0131-R01-AC-001',
      'BP-BLUEPRINT-0132-R01-AC-001',
      'BP-BLUEPRINT-0133-R01-AC-001',
      'BP-BLUEPRINT-0220-R01-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_IDENTITY_ACCESS_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'recent-reauth',
      'throttle-grant-write',
      'school-administrator-grant',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path:
      'intent replay returns the first nomination; a changed request under the same intent is a typed conflict, never a second nomination',
    purpose: 'name another person to approve one family at one leaf school',
    resource_scope:
      'one nomination at the leaf school in the path inside the caller tenant, for an active member of that school',
    duty_separation:
      'nobody names themselves; a forbidden duty combination is refused; naming confers no approval on the administrator',
    projection: 'the nomination view; no role label or rank creates authority',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:access.named_approver.issue',
  },
  {
    catalogue_operation_id: 'access.named_approver.withdraw',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding:
      'POST /api/v1/access/schools/:organizationId/approvers/:id/withdrawals',
    client_versions: [],
    requirement_id: 'BP-GRANT-REVOKE-001',
    acceptance_ids: [
      'BP-GRANT-REVOKE-AC-001',
      'BP-BLUEPRINT-0045-R03-AC-001',
      'BP-BLUEPRINT-0220-R02-AC-001',
      'BP-BLUEPRINT-0243-R02-AC-001',
      'BP-BLUEPRINT-0360-R02-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: ['access.named_approver.issue'],
    data_class: 'TENANT_IDENTITY_ACCESS_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'recent-reauth',
      'throttle-grant-write',
      'school-administrator-grant',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path:
      'intent replay returns the recorded withdrawal; the nomination row stays',
    purpose: 'end one nomination by appending its withdrawal',
    resource_scope:
      'one nomination (path id) of the leaf school in the path inside the caller tenant',
    duty_separation: 'nobody withdraws their own nomination',
    projection: 'the withdrawn nomination view only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:access.named_approver.withdraw',
  },
];
