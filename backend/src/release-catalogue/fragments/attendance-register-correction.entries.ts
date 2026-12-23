/**
 * Release-catalogue entries of the two submitted-register operations
 * (BP-ATTENDANCE-CORRECT-001): correct one mark, and reopen an approved
 * register.
 *
 * A catalogue entry is identity and grants nothing: a release runtime serves an
 * id only when its signed authority names it. Both are disabled until every
 * reader of a register's marks reports the effective mark (feature 31).
 *
 * The release-catalogue build check evaluates release-catalogue.entries.ts as
 * text and refuses a runtime import, so that file carries a literal copy of
 * the block below; the spec beside this file holds the two equal.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

const BACKEND_ARTIFACT_MEMBER = 'backend';
const DENIAL_SIGNAL = 'operation_gate_denied_total';

// ---------------------------------------------------------------- copied block
/** Submitted-register correction. Listing is not admission: nothing is enabled. */
const REGISTER_CORRECTION_ACCEPTANCE: readonly string[] = [
  'BP-ATTENDANCE-CORRECT-AC-001',
  'BP-BLUEPRINT-0054-R02-AC-001',
  'BP-BLUEPRINT-0366-R04-AC-001',
  'BP-BLUEPRINT-0473-R05-AC-001',
  'BP-BLUEPRINT-0518-R06-AC-001',
];

function registerCorrectionEntry(
  id: string,
  binding: string,
  authorityGates: readonly string[],
  words: Pick<
    CatalogueEntry,
    | 'recovery_path'
    | 'purpose'
    | 'resource_scope'
    | 'duty_separation'
    | 'projection'
  >,
): CatalogueEntry {
  return {
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding,
    client_versions: [],
    requirement_id: 'BP-ATTENDANCE-CORRECT-001',
    acceptance_ids: REGISTER_CORRECTION_ACCEPTANCE,
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'release-evidence-admission',
      ...authorityGates,
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    ...words,
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${id}`,
  };
}

export const ATTENDANCE_REGISTER_CORRECTION_CATALOGUE_ENTRIES: readonly CatalogueEntry[] =
  [
    registerCorrectionEntry(
      'attendance.register.mark.correct',
      'POST /api/v1/attendance/records/:id/corrections',
      ['school-capability'],
      {
        recovery_path:
          'intent replay returns the same version; a stale base_version_no is a typed conflict, never an in-place overwrite',
        purpose:
          'append one reasoned version of one stored mark of a submitted or completed register',
        resource_scope:
          'one register (path id) inside the caller tenant and its class school, for a caller permitted to mark that class',
        duty_separation:
          'the stored mark and earlier versions stay immutable; an approved register refuses',
        projection: 'the appended correction version only',
      },
    ),
    registerCorrectionEntry(
      'attendance.register.reopen',
      'POST /api/v1/attendance/records/:id/reopen',
      ['school-capability', 'register-approver'],
      {
        recovery_path:
          'intent replay returns the same reopening and never reopens a second time',
        purpose: 'return one approved register to submitted, with a reason',
        resource_scope:
          'one register (path id) inside the caller tenant and its class school, for an administrator of that school who may approve it',
        duty_separation:
          'only approval authority reopens; no mark changes and no approval is recorded',
        projection: 'the recorded reopening and the register status',
      },
    ),
  ];
