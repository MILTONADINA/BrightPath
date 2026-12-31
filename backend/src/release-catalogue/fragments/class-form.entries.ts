/**
 * P1-3: the two reads of the class form under the stored school grant. A
 * catalogue entry grants nothing: a release runtime serves an id only when its
 * signed authority names it.
 *
 * release-catalogue.entries.ts carries a literal copy of the block below; the
 * spec beside this file holds the two equal.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

const BACKEND_ARTIFACT_MEMBER = 'backend';
const DENIAL_SIGNAL = 'operation_gate_denied_total';

// ---------------------------------------------------------------- copied block
// PENDING REGISTRATION (ledger BM-296): each its own id, on no release list.
function classFormEntry(
  id: string,
  binding: string,
  family: string,
  words: Pick<CatalogueEntry, 'purpose' | 'projection'>,
): CatalogueEntry {
  return {
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding,
    client_versions: [],
    requirement_id: `BP-SCHOOL-CLASS-FORM-${family}-LIST-001`,
    acceptance_ids: [`BP-SCHOOL-CLASS-FORM-${family}-LIST-AC-001`],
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
    signals: [DENIAL_SIGNAL],
    recovery_path: 'read the page again; nothing is written',
    resource_scope:
      'the one school where the caller holds BP-ACADEMIC-COHORT-001, inside the session tenant',
    duty_separation: 'read-only; creating a class is a separate operation',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${id}`,
    ...words,
  };
}

export const CLASS_FORM_CATALOGUE_ENTRIES: readonly CatalogueEntry[] = [
  classFormEntry(
    'classes.class_form.class_list',
    'GET /api/v1/classes/form/classes',
    'CLASS',
    {
      purpose: 'list the classes of the granted school on the class form',
      projection:
        'class id, name, grade level, room, capacity, class teacher and enrolled count',
    },
  ),
  classFormEntry(
    'classes.class_form.grade_level_list',
    'GET /api/v1/classes/form/grade-levels',
    'GRADE-LEVEL',
    {
      purpose: 'offer the grade levels the class form chooses from',
      projection: 'grade level rows of the school and the tenant-wide ones',
    },
  ),
];
