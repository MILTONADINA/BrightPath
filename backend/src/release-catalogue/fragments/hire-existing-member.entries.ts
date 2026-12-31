/**
 * Catalogue rows of the two "hire an existing member" routes (feature 17
 * D17-HIRE-001 to 005), both DISABLED: listing is not enabling. The requirement
 * id is PENDING REGISTRATION (ledger BM-070); the register is the owner's.
 * release-catalogue.entries.ts carries the same function, because the build
 * checks evaluate that file alone; the spec beside this file keeps the two
 * equal. Literal data only.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

function hireExistingMemberEntries(): CatalogueEntry[] {
  // PENDING REGISTRATION (ledger BM-070): no register row names this act yet.
  const shared = {
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    client_versions: [],
    requirement_id: 'BP-EMPLOYMENT-HIRE-001',
    acceptance_ids: ['BP-EMPLOYMENT-HIRE-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_EMPLOYMENT_RECORD',
    signals: ['operation_gate_denied_total'],
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
  } as const;
  return [
    {
      ...shared,
      catalogue_operation_id: 'employment.existing_member.candidates.read',
      binding: 'GET /api/v1/schools/:organizationId/staff-candidates',
      effect_class: 'NONE',
      idempotency: 'NONE',
      gates: [
        'supabase-session',
        'school-administrator-authority',
        'second-factor',
        'read-only',
        'tenant-school-predicate',
        'manifest-admission',
      ],
      audit_policy: 'denial-audited-no-payload',
      recovery_path: 'stateless read; no effect to replay',
      purpose: 'list school members who have no staff record, by name',
      resource_scope:
        'the staff members of one leaf school of the session tenant',
      duty_separation: 'only a current school administrator of that school',
      projection: 'sign-in id and display name only',
      semantic_digest: 'sem.v1:employment.existing_member.candidates.read',
    },
    {
      ...shared,
      catalogue_operation_id: 'employment.existing_member.hire',
      binding: 'POST /api/v1/schools/:organizationId/staff-records',
      effect_class: 'ZERO_OR_ONE',
      idempotency: 'INTENT_ID',
      gates: [
        'supabase-session',
        'school-administrator-authority',
        'second-factor',
        'intent-idempotency',
        'tenant-school-predicate',
        'seat-quota',
        'manifest-admission',
      ],
      audit_policy: 'append-only-employment-audit-fact',
      recovery_path:
        'intent replay returns the first record; a second hire is a typed conflict',
      purpose: 'record one existing school member as staff; grants nothing',
      resource_scope: 'one staff record at the session leaf school',
      duty_separation:
        'only a current school administrator of that school; a hire grants nothing',
      projection: 'the new record id, person id and school id only',
      semantic_digest: 'sem.v1:employment.existing_member.hire',
    },
  ];
}

export const HIRE_EXISTING_MEMBER_CATALOGUE_ENTRIES: readonly CatalogueEntry[] =
  hireExistingMemberEntries();
