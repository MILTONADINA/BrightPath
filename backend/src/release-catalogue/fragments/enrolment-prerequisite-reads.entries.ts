/**
 * Release-catalogue entries of the two FR-021 enrolment prerequisite reads.
 *
 * A catalogue entry is identity and grants nothing: a release runtime serves an
 * id only when its signed authority names it. The requirement id is in
 * LIST_A_OPERATION_IDS, so the hosted first-school build allowlist
 * (backend/scripts/hosted-release-root.cjs) includes both handlers.
 *
 * The release-catalogue build check evaluates release-catalogue.entries.ts as
 * text and refuses a runtime import, so that file carries a literal copy of
 * the block below; the spec beside this file holds the two equal.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

const BACKEND_ARTIFACT_MEMBER = 'backend';
const DENIAL_SIGNAL = 'operation_gate_denied_total';

// ---------------------------------------------------------------- copied block
/** FR-021 reads. Listing is not admission: nothing below is enabled. */
const ENROLMENT_PREREQUISITE_READ_ACCEPTANCE: readonly string[] = [
  'BP-ENROLMENT-CREATE-AC-001',
  'BP-BLUEPRINT-0051-R01-AC-001',
  'BP-BLUEPRINT-0204-R01-AC-001',
  'BP-BLUEPRINT-0205-R01-AC-001',
  'BP-BLUEPRINT-0215-R02-AC-001',
  'BP-BLUEPRINT-0470-R04-AC-001',
  'BP-BLUEPRINT-0471-R01-AC-001',
  'BP-BLUEPRINT-0545-R04-AC-001',
];

function enrolmentPrerequisiteReadEntry(
  id: string,
  binding: string,
  purpose: string,
  resourceScope: string,
  projection: string,
): CatalogueEntry {
  return {
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding,
    client_versions: [],
    requirement_id: 'BP-ENROLMENT-CREATE-001',
    acceptance_ids: ENROLMENT_PREREQUISITE_READ_ACCEPTANCE,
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
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose,
    resource_scope: resourceScope,
    duty_separation: 'read-only; no record is changed by this read',
    projection,
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${id}`,
  };
}

export const ENROLMENT_PREREQUISITE_READ_CATALOGUE_ENTRIES: readonly CatalogueEntry[] =
  [
    enrolmentPrerequisiteReadEntry(
      'enrolment.prerequisite.list',
      'GET /api/v1/enrolment-prerequisites',
      'list the unused prerequisite records of one learner that enrolment would accept now',
      'records of one learner at the query organization_id, covered by the caller school grant inside the session tenant; the learner is re-read at that school',
      'a keyset page of at most 100 prerequisite record views',
    ),
    enrolmentPrerequisiteReadEntry(
      'enrolment.prerequisite-policy.published-kinds',
      'GET /api/v1/enrolment-prerequisite-policies/published-kinds',
      'read the prerequisite kinds of one school published enrolment-prerequisite policy',
      'the published policy version of the query organization_id, covered by the caller school grant inside the session tenant; never a draft',
      'the policy version id and its prerequisite kinds only',
    ),
  ];
// ------------------------------------------------------------ end copied block
