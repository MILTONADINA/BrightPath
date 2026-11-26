/**
 * Typed release-catalogue entries for the FIRST_SCHOOL_PORTAL_V1 academic rows
 * 15-22 (P2 piece P1; CTO decisions OPEN-1 and OPEN-2). Spread into
 * RELEASE_CATALOGUE_ENTRIES by release-catalogue.entries.ts.
 *
 * One entry per profile row, each bound to the one route that performs that
 * row's effect at one leaf school. Rows 15-20 have no entry:
 *   - 15 BP-ACADEMIC-CALENDAR-001, 17 BP-ACADEMIC-SUBJECT-001,
 *     18 BP-ACADEMIC-COHORT-001, 19 BP-ACADEMIC-ASSIGNMENT-001 and
 *     20 BP-ASSESSMENT-POLICY-001: the row's create/supersede (or
 *     assign/remove) effect is split over two or more routes (draft + publish,
 *     create + supersede, assign + end), and one entry carries one binding.
 *   - 16 BP-ACADEMIC-LEVEL-001: POST /academic/grade-levels accepts an omitted
 *     organization_id and then writes a tenant-wide row with no school
 *     predicate.
 * Listing is not enabling: each binding is served only when the active
 * manifest admits its exact operation id.
 *
 * Like the entries file, this file holds only type imports and literal data.
 */
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';

// Literal copies of the entries-file constants: importing them would make the
// two files import each other.
const ARTIFACT_MEMBER = 'backend';
const DENIAL_SIGNAL = 'operation_gate_denied_total';

export const ACADEMIC_ROW_CATALOGUE_ENTRIES: readonly CatalogueEntry[] = [
  {
    catalogue_operation_id: 'enrolment.membership.create',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: ARTIFACT_MEMBER,
    binding: 'POST /api/v1/enrolment-memberships',
    client_versions: [],
    requirement_id: 'BP-ENROLMENT-CREATE-001',
    acceptance_ids: [
      'BP-ENROLMENT-CREATE-AC-001',
      'BP-BLUEPRINT-0051-R01-AC-001',
      'BP-BLUEPRINT-0204-R01-AC-001',
      'BP-BLUEPRINT-0205-R01-AC-001',
      'BP-BLUEPRINT-0215-R02-AC-001',
      'BP-BLUEPRINT-0470-R04-AC-001',
      'BP-BLUEPRINT-0471-R01-AC-001',
      'BP-BLUEPRINT-0545-R04-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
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
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the same membership; a lost response is reconciled by intent id, never a second membership',
    purpose:
      'create one learner-school-period-cohort membership from one authorized, unconsumed prerequisite',
    resource_scope:
      'one membership at the body organization_id, covered by the caller school grant inside the session tenant; learner, cohort version and prerequisite are re-read at that school',
    duty_separation:
      'prerequisite policy and prerequisite authorization are separate operations; the membership consumes its prerequisite exactly once',
    projection:
      'the membership view (ids, cohort and calendar version, effective date, status) only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:enrolment.membership.create',
  },
  {
    catalogue_operation_id: 'progression.enrolment.withdraw',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: ARTIFACT_MEMBER,
    binding: 'POST /api/v1/enrollments/:id/withdraw',
    client_versions: [],
    requirement_id: 'BP-PROGRESSION-WITHDRAW-001',
    acceptance_ids: [
      'BP-PROGRESSION-WITHDRAW-AC-001',
      'BP-BLUEPRINT-0034-R01-AC-001',
      'BP-BLUEPRINT-0210-R04-AC-001',
      'BP-BLUEPRINT-0213-R01-AC-001',
      'BP-BLUEPRINT-0548-R04-AC-001',
      'BP-BLUEPRINT-0557-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'throttle-withdraw',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the recorded exit; a terminal enrolment is refused under the status compare-and-set',
    purpose:
      'end one active enrolment at an explicit past effective time and reason, closing only active operational memberships',
    resource_scope:
      'one enrolment (path id) inside the session tenant whose learner belongs to a school the caller withdrawal grant covers',
    duty_separation:
      'withdrawal implies no other progression decision; financial, academic and audit history is retained; corrections are a separate operation',
    projection:
      'the exit view (exit id, effective time, reason, closed memberships) only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:progression.enrolment.withdraw',
  },
];
