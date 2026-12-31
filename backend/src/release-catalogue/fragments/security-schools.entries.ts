/**
 * Release-catalogue entry of the school list of the security school selector
 * (feature 33 AC-SCHOOL-LIST).
 *
 * A catalogue entry is identity and grants nothing. The requirement id is
 * pending registration and on no release list. release-catalogue.entries.ts
 * carries a literal copy of the block below (its build check refuses a runtime
 * import); the spec beside this file holds the two equal.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

// PENDING REGISTRATION (ledger BM-242, PROVISIONAL): the list's own id.
export const SECURITY_SCHOOL_CATALOGUE_ENTRIES: readonly CatalogueEntry[] = [
  {
    catalogue_operation_id: 'security.school.own_list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'GET /api/v1/security-ops/my-schools',
    client_versions: [],
    requirement_id: 'BP-SECURITY-SCHOOL-SELECT-READ-001',
    acceptance_ids: ['BP-SECURITY-SCHOOL-SELECT-READ-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_SECURITY_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'read-only',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'list the schools the caller holds security authority at',
    resource_scope: 'own live grants and nominations in the session tenant',
    duty_separation: 'read-only; no record is changed by this read',
    projection: 'at most 200 school ids with a display name',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:security.school.own_list',
  },
];
