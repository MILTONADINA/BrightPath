/**
 * Wiring wave m: catalogue entries for the conduct purpose-grant operations,
 * kept apart from release-catalogue.entries.ts for the joiner. Nothing loads
 * this file, and listing would not enable anything: no entry has a boot rule
 * and no manifest admits these ids.
 *
 * Register row (docs/product/PRODUCT_REQUIREMENT_REGISTER.csv):
 * BP-BLUEPRINT-0741-001, "each protected partition requires its exact current
 * purpose grant" (issue, renewal and withdrawal of that grant).
 *
 * No row: the three /disciplinary/conduct/safety-assignments routes
 * (appointment, revocation, reinstatement of safety and retention authority).
 * They stay unmapped, which a release-restricted runtime refuses.
 *
 * Literal data and type imports only, as the catalogue check requires.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

export const WAVE_M_CATALOGUE_ENTRIES: readonly CatalogueEntry[] = [
  {
    catalogue_operation_id: 'conduct.purpose_grant.issue',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'POST /api/v1/disciplinary/conduct/purpose-grants',
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0741-001',
    acceptance_ids: ['BP-BLUEPRINT-0741-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_CONDUCT_AUTHORITY',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'school-named-approver',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'success-audited-denial-logged-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path:
      'replay the same intent and body for the same receipt; withdraw a grant issued in error',
    purpose: 'give one person one conduct partition until a stated expiry',
    resource_scope:
      'session tenant and one active school; the named principal and partition',
    duty_separation:
      'only a school-named conduct.purpose_grants approver; nobody grants to themselves',
    projection: 'grant id and version only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:conduct.purpose_grant.issue',
  },
  {
    catalogue_operation_id: 'conduct.purpose_grant.renew',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'POST /api/v1/disciplinary/conduct/purpose-grants/:id/renewals',
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0741-001',
    acceptance_ids: ['BP-BLUEPRINT-0741-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_CONDUCT_AUTHORITY',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'school-named-approver',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'success-audited-denial-logged-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path:
      'replay the same intent and body for the same receipt; withdraw a grant renewed in error',
    purpose: 'continue one conduct partition grant to a later stated expiry',
    resource_scope:
      'session tenant and one active school; one existing live purpose grant',
    duty_separation:
      'only a school-named conduct.purpose_grants approver; nobody renews their own grant',
    projection: 'successor grant id and version only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:conduct.purpose_grant.renew',
  },
  {
    catalogue_operation_id: 'conduct.purpose_grant.withdraw',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'POST /api/v1/disciplinary/conduct/purpose-grants/:id/withdrawals',
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0741-001',
    acceptance_ids: ['BP-BLUEPRINT-0741-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_CONDUCT_AUTHORITY',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'school-named-approver',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'success-audited-denial-logged-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path:
      'replay the same intent and body for the same receipt; issue a new grant if withdrawn in error',
    purpose: 'end one conduct partition grant at once',
    resource_scope:
      'session tenant and one active school; one existing purpose grant',
    duty_separation:
      'only a school-named conduct.purpose_grants approver; nobody withdraws their own grant',
    projection: 'grant id and version only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:conduct.purpose_grant.withdraw',
  },
];
