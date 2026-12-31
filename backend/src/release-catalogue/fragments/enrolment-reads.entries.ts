/**
 * Catalogue rows of the two enrolment reads (feature 31 FR-041/FR-042). No row
 * has a boot rule or client version, so the release admission gate refuses each
 * one until a signed manifest lists it; that is an owner act.
 * release-catalogue.entries.ts carries the same rows, because the build checks
 * evaluate that file alone and cannot follow an import;
 * enrolment-reads.entries.spec.ts keeps the two equal. Literal data only.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

export const ENROLMENT_READ_CATALOGUE_ENTRIES: readonly CatalogueEntry[] = [
  {
    catalogue_operation_id: 'enrolment.prerequisite-policy.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'GET /api/v1/enrolment-prerequisite-policies/published',
    client_versions: [],
    requirement_id: 'enrolment.prerequisite-policy.read',
    acceptance_ids: ['enrolment.prerequisite-policy.read'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'read-only',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'stateless read; no effect to replay',
    purpose: "read the school's current published prerequisite policy",
    resource_scope:
      'the one leaf school of the caller school grant inside the session tenant',
    duty_separation:
      'reading a policy neither drafts nor publishes one; those are separate operations',
    projection: 'the policy version view, or a null policy',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:enrolment.prerequisite-policy.read',
  },
  {
    catalogue_operation_id: 'enrolment.membership.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'GET /api/v1/enrolment-memberships',
    client_versions: [],
    requirement_id: 'enrolment.membership.list',
    acceptance_ids: ['enrolment.membership.list'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'read-only',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'list the memberships of one cohort, with any recorded end',
    resource_scope:
      'one cohort of a school of the caller school grant inside the session tenant, keyset pages of at most 100',
    duty_separation:
      'listing changes nothing; enrolment and withdrawal are separate operations',
    projection: 'the declared membership list fields only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:enrolment.membership.list',
  },
];
