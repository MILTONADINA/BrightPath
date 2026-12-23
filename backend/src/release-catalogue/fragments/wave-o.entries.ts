/**
 * Wiring wave o (J004, P1#58): the school publication policy operations that no
 * compiled catalogue entry lists yet. All four are described by row
 * BP-ASSESSMENT-POLICY-001 of docs/product/PRODUCT_REQUIREMENT_REGISTER.csv.
 * `publication.policy.current.read` is already listed and is not repeated.
 *
 * NOT LOADED. release-catalogue.entries.ts may hold no runtime import, so it
 * does not import this file. Listing is not enabling, but loading these needs an
 * owner decision first: BP-ASSESSMENT-POLICY-001 is a list A row, and the
 * practice release root enables every compiled entry of a list A row.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

/** The register row's acceptance ids, in its order. */
const ACCEPTANCE_IDS: readonly string[] = [
  'BP-ASSESSMENT-POLICY-AC-001',
  'BP-BLUEPRINT-0174-R02-AC-001',
  'BP-BLUEPRINT-0175-R01-AC-001',
  'BP-BLUEPRINT-0176-R02-AC-001',
];

export const WAVE_O_CATALOGUE_ENTRIES: readonly CatalogueEntry[] = [
  {
    catalogue_operation_id: 'publication.policy.template.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'GET /api/v1/academic-publication/policy/template',
    client_versions: [],
    requirement_id: 'BP-ASSESSMENT-POLICY-001',
    acceptance_ids: ACCEPTANCE_IDS,
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'read the v1 prefill for a school publication policy',
    resource_scope:
      'a constant prefill served to a policy capability holder of one leaf school; no stored row is read and no school is caller-selected',
    duty_separation: 'read-only; never stores or signs a policy',
    projection:
      'the labelled v1 template values only, never a school or another school policy',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:publication.policy.template.read',
  },
  {
    catalogue_operation_id: 'publication.policy.pending.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'GET /api/v1/academic-publication/policy/drafts/pending',
    client_versions: [],
    requirement_id: 'BP-ASSESSMENT-POLICY-001',
    acceptance_ids: ACCEPTANCE_IDS,
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'stateless read; no effect to replay',
    purpose:
      'read the unsigned publication policy draft a second holder is asked to sign',
    resource_scope:
      'one leaf school inside the session tenant, derived from the server-owned profile and live policy capability grants; no caller-selected school',
    duty_separation:
      'read-only; lets the second person review before signing and tells the drafter they cannot sign',
    projection:
      'the newest unsigned, unsuperseded draft newer than the signed version, its recorded drafter and whether the reader is that drafter, or explicit null',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:publication.policy.pending.read',
  },
  {
    catalogue_operation_id: 'publication.policy.draft.create',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'POST /api/v1/academic-publication/policy/drafts',
    client_versions: [],
    requirement_id: 'BP-ASSESSMENT-POLICY-001',
    acceptance_ids: ACCEPTANCE_IDS,
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path:
      'replay the same Idempotency-Key and body after a lost response; a changed body under that key is refused',
    purpose: 'record an unsigned school publication policy version',
    resource_scope:
      'one new policy version of one leaf school inside the session tenant; no caller-selected school',
    duty_separation:
      'the drafter is recorded on the version and can never sign it',
    projection: 'the recorded draft version of the caller school only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:publication.policy.draft.create',
  },
  {
    catalogue_operation_id: 'publication.policy.sign',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'POST /api/v1/academic-publication/policy/drafts/:id/sign',
    client_versions: [],
    requirement_id: 'BP-ASSESSMENT-POLICY-001',
    acceptance_ids: ACCEPTANCE_IDS,
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path:
      'replay the same Idempotency-Key after a lost response; the key used for another draft is refused',
    purpose:
      'sign one publication policy draft and supersede the signed version before it',
    resource_scope:
      'one draft of one leaf school inside the session tenant; another school or tenant draft is not found',
    duty_separation:
      'a second holder of the same school capability signs; the recorded drafter is refused and a draft with no recorded drafter cannot be signed',
    projection: 'the signed version of the caller school only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:publication.policy.sign',
  },
];
