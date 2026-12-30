/**
 * The catalogue fragment for the reads a grant-only teacher is admitted to.
 * release-catalogue.entries.ts holds a literal copy (it may contain no runtime
 * import), and release-catalogue-teacher-grant-reads.spec.ts holds the two
 * equal. Listing is not enabling: a binding is served only when the active
 * manifest admits its exact operation id.
 *
 * PENDING REGISTRATION: each row cites a pending requirement id of its own, on
 * no release list, so no root selects it. The assessment read is ledger BM-241
 * (not BP-GRADE-DRAFT-001, list A); the event feed is ledger BM-242.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

export const TEACHER_GRANT_READ_ENTRIES: readonly CatalogueEntry[] = [
  {
    catalogue_operation_id: 'assessments.assessment.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'GET /api/v1/assessments/:id',
    client_versions: [],
    requirement_id: 'BP-ASSESSMENT-READ-001',
    acceptance_ids: ['BP-ASSESSMENT-READ-AC-001'],
    scope_kind: 'TENANT',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'tenant-predicate', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read after session or grant refresh',
    purpose: 'read the one assessment a teacher is about to mark',
    resource_scope:
      'one assessment inside the caller tenant; a grant-only teacher reads it only for a granted school and a class and subject assigned now',
    duty_separation:
      'read-only; the draft grant admits no statistics, grade rows or other assessment operation',
    projection:
      'the assessment with its class, subject and term labels; no learner or grade row',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:assessments.assessment.read',
  },
  {
    catalogue_operation_id: 'events.feed.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'GET /api/v1/events',
    client_versions: [],
    requirement_id: 'BP-EVENT-FEED-GRANT-READ-001',
    acceptance_ids: ['BP-EVENT-FEED-GRANT-READ-AC-001'],
    scope_kind: 'TENANT',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'tenant-predicate', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'poll again from the last cursor or resynchronize',
    purpose: 'catch up on the durable event hints the caller may see',
    resource_scope:
      'hints inside the caller tenant; a grant-only teacher receives only its own, revalidated on every poll',
    duty_separation: 'read-only; a hint grants no access to what it names',
    projection: 'non-authoritative refetch hints and an opaque scoped cursor',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:events.feed.read',
  },
];
