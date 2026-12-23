/**
 * Catalogue rows of the four cohort-to-section link routes (feature 96 FR-013).
 * PENDING REGISTRATION (ledger BM-147, which replaces the ruling in BM-133): they
 * cite their own id, which no release list names, because no selector reads a
 * disabled marker. No row has a boot rule, so the release admission gate refuses
 * each one in a restricted runtime.
 * supervisor ruling 2026-12-23, owner confirms before main
 * Review file: merge-receipts/verifier-section-link-pending-id-b3695919f9.json
 * release-catalogue.entries.ts carries the same rows, because the build checks
 * evaluate that file alone and cannot follow an import;
 * cohort-section-links.entries.spec.ts keeps the two equal. Literal data only.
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

const SHARED: Shared = {
  operation_class: 'BUSINESS_HTTP',
  artifact_member: 'backend',
  client_versions: [],
  requirement_id: 'BP-ENROLMENT-SECTION-LINK-001',
  acceptance_ids: ['BP-ENROLMENT-SECTION-LINK-AC-001'],
  scope_kind: 'TENANT_SCHOOL_RESOURCE',
  authentication_class: 'USER',
  dependencies: [],
  data_class: 'TENANT_ACADEMIC_RECORD',
  signals: ['operation_gate_denied_total'],
  effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
};

export const COHORT_SECTION_LINK_CATALOGUE_ENTRIES: readonly CatalogueEntry[] =
  [
    {
      ...SHARED,
      catalogue_operation_id: 'enrolment.cohort_section_link.draft',
      binding:
        'POST /api/v1/enrolment/schools/:organizationId/cohort-section-links',
      effect_class: 'ZERO_OR_ONE',
      gates: [
        'supabase-session',
        'school-capability',
        'tenant-school-predicate',
        'intent-idempotency',
        'manifest-admission',
      ],
      audit_policy: 'append-only-versioned-record',
      recovery_path: 'a repeated draft returns the same open draft',
      purpose: 'draft the link of one cohort version to one class section',
      resource_scope:
        'one draft link at the path school, covered by the caller school grant',
      duty_separation: 'the drafter never publishes the draft',
      projection: 'the declared link fields only',
      semantic_digest: 'sem.v1:enrolment.cohort_section_link.draft',
      idempotency: 'INTENT_ID',
    },
    {
      ...SHARED,
      catalogue_operation_id: 'enrolment.cohort_section_link.publish',
      binding:
        'POST /api/v1/enrolment/schools/:organizationId/cohort-section-links/:linkId/publication',
      effect_class: 'ZERO_OR_ONE',
      gates: [
        'supabase-session',
        'named-approver',
        'tenant-school-predicate',
        'intent-idempotency',
        'manifest-admission',
      ],
      audit_policy: 'append-only-versioned-record',
      recovery_path:
        'a repeated publication is refused; the list shows the published link',
      purpose: 'publish a drafted cohort-to-section link',
      resource_scope: 'one link (path id) of the path school',
      duty_separation:
        'only the person the school named for cohort_section_link, never the drafter',
      projection: 'the declared link fields only',
      semantic_digest: 'sem.v1:enrolment.cohort_section_link.publish',
      idempotency: 'INTENT_ID',
    },
    {
      ...SHARED,
      catalogue_operation_id: 'enrolment.cohort_section_link.list',
      binding:
        'GET /api/v1/enrolment/schools/:organizationId/cohort-section-links',
      effect_class: 'NONE',
      gates: [
        'supabase-session',
        'school-capability-or-named-approver',
        'read-only',
        'tenant-school-predicate',
        'manifest-admission',
      ],
      audit_policy: 'denial-audited-no-payload',
      recovery_path: 'stateless read; no effect to replay',
      purpose: 'list the cohort-to-section links of one school',
      resource_scope: 'the links of the path school of the session tenant',
      duty_separation:
        'a holder of the enrolment capability or the named approver',
      projection: 'the declared link page fields only',
      semantic_digest: 'sem.v1:enrolment.cohort_section_link.list',
      idempotency: 'NONE',
    },
    {
      ...SHARED,
      catalogue_operation_id: 'enrolment.cohort_section_link.section_options',
      binding:
        'GET /api/v1/enrolment/schools/:organizationId/cohort-section-links/section-options',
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
      recovery_path: 'stateless read; no effect to replay',
      purpose: 'list the sections of one school a cohort version may link to',
      resource_scope:
        'the sections of the path school in the cohort version academic year',
      duty_separation: 'a holder of the enrolment capability',
      projection: 'section id, section name and class name only',
      semantic_digest: 'sem.v1:enrolment.cohort_section_link.section_options',
    },
  ];
