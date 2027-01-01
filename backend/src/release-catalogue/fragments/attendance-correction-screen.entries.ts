/**
 * Release-catalogue entries of the correction screen's reads and the second
 * person (feature 31, rules 18-20). Each cites its own operation id, pending
 * registration, so no list row can admit it: all six are disabled.
 *
 * The build check evaluates release-catalogue.entries.ts as text and refuses a
 * runtime import, so that file carries a literal copy of the block below; the
 * spec beside this file holds the two equal.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

const BACKEND_ARTIFACT_MEMBER = 'backend';
const DENIAL_SIGNAL = 'operation_gate_denied_total';

// ---------------------------------------------------------------- copied block
/** Correction screen reads and the second person (feature 31, rules 18-20). */
function correctionScreenEntry(
  name: string,
  binding: string,
  writes: boolean,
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
  const id = `attendance.register.correction.${name}`;
  return {
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding,
    client_versions: [],
    requirement_id: id,
    acceptance_ids: [id],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: writes ? 'ZERO_OR_ONE' : 'NONE',
    idempotency: writes ? 'INTENT_ID' : 'NONE',
    gates: [
      'supabase-session',
      'release-evidence-admission',
      ...authorityGates,
      'tenant-school-predicate',
      ...(writes ? ['intent-idempotency'] : []),
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    ...words,
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${id}`,
  };
}

export const ATTENDANCE_CORRECTION_SCREEN_CATALOGUE_ENTRIES: readonly CatalogueEntry[] =
  [
    correctionScreenEntry(
      'classes',
      'GET /api/v1/attendance/correctable-classes',
      false,
      ['school-capability'],
      {
        recovery_path: 'a repeated read returns the current page',
        purpose: 'list the classes the caller may correct',
        resource_scope: 'classes of the granted schools the caller may mark',
        duty_separation: 'a stored grant; no role label',
        projection: 'one keyset page of classes',
      },
    ),
    correctionScreenEntry(
      'registers',
      'GET /api/v1/attendance/correctable-classes/:id/registers',
      false,
      ['school-capability'],
      {
        recovery_path: 'a repeated read returns the current page',
        purpose: 'list the submitted registers of one class',
        resource_scope: 'one class the caller may mark',
        duty_separation: 'a stored grant; no role label',
        projection: 'one keyset page of registers',
      },
    ),
    correctionScreenEntry(
      'sheet',
      'GET /api/v1/attendance/records/:id/correction-sheet',
      false,
      ['school-capability'],
      {
        recovery_path: 'a repeated read returns the current page',
        purpose: 'read the marks of one register with their earlier versions',
        resource_scope: 'one register of a class the caller may mark',
        duty_separation: 'a stored grant; no role label',
        projection: 'the register and one keyset page of marks',
      },
    ),
    correctionScreenEntry(
      'propose',
      'POST /api/v1/attendance/records/:id/correction-requests',
      true,
      ['school-capability'],
      {
        recovery_path:
          'intent replay returns the same request; one waiting request per mark',
        purpose:
          'send one correction to a second person where the published policy asks for one',
        resource_scope: 'one register of a class the caller may mark',
        duty_separation:
          'the mark does not move; the requester cannot decide it',
        projection: 'the waiting request only',
      },
    ),
    correctionScreenEntry(
      'pending',
      'GET /api/v1/attendance/correction-requests',
      false,
      ['school-capability'],
      {
        recovery_path: 'a repeated read returns the current page',
        purpose: 'list corrections waiting for a second person',
        resource_scope: 'waiting requests of the schools the caller approves',
        duty_separation: 'a stored approver grant; no role label',
        projection: 'one keyset page of requests',
      },
    ),
    correctionScreenEntry(
      'decide',
      'POST /api/v1/attendance/correction-requests/:id/decision',
      true,
      ['school-capability', 'second-factor'],
      {
        recovery_path:
          'intent replay returns the same decision; a moved mark is a typed conflict',
        purpose: 'approve or reject one waiting correction',
        resource_scope: 'one waiting request of a school the caller approves',
        duty_separation:
          'the approver is not the requester and proves a second factor',
        projection: 'the decided request only',
      },
    ),
  ];
