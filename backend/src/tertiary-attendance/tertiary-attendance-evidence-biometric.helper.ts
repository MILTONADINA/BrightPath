import type { TertiaryAttendanceAdmissionService } from './tertiary-attendance-admission.service';
import { evaluateBiometricMatch } from './tertiary-attendance-biometric.helper';
import {
  assertBiometricActivation,
  EVIDENCE_OPS,
  evidenceScope,
  requireEvidenceIdempotencyKey,
  type EvidenceActor,
} from './tertiary-attendance-evidence-flow.helper';
import {
  assertSessionLecturer,
  notAssignedLecturer,
} from './tertiary-attendance-lecturer.helper';
import type { TertiaryAttendanceStore } from './tertiary-attendance-store.port';
import type {
  TertiaryAttendanceBiometricEnrolmentDto,
  TertiaryAttendanceBiometricMatchDto,
  TertiaryAttendanceBiometricMatchViewDto,
} from './dto/evidence-biometric.dto';

/** Refused for every caller: see features/feature-85, "Assigned-lecturer binding". */
export function enrolBiometricEvidence(
  admission: TertiaryAttendanceAdmissionService,
  actor: EvidenceActor,
  dto: TertiaryAttendanceBiometricEnrolmentDto,
  key?: string,
): Promise<never> {
  // Every refusal below throws inside the executor, so it surfaces as a rejection.
  return new Promise<never>(() => {
    admission.assertAdmitted(EVIDENCE_OPS.biometric, {
      method: 'biometric',
      roles: actor.roles,
    });
    requireEvidenceIdempotencyKey(key);
    void dto; // never logged or forwarded: the DTO has no template field and nothing is stored
    assertBiometricActivation();
    // An enrolment names no session or offering, so no lecturer is assigned to it.
    throw notAssignedLecturer();
  });
}

/** FR-009: a match is separate evidence; it never commits attendance (TertiaryAttendanceEvidenceService). */
export async function matchBiometricEvidence(
  admission: TertiaryAttendanceAdmissionService,
  store: Pick<TertiaryAttendanceStore, 'isAssignedLecturer'>,
  actor: EvidenceActor,
  dto: TertiaryAttendanceBiometricMatchDto,
  key?: string,
): Promise<TertiaryAttendanceBiometricMatchViewDto> {
  admission.assertAdmitted(EVIDENCE_OPS.biometric, {
    method: 'biometric',
    roles: actor.roles,
  });
  requireEvidenceIdempotencyKey(key);
  assertBiometricActivation();
  const scope = evidenceScope(actor, dto.organization_id);
  await assertSessionLecturer(store, scope, dto.session_id, actor.actorId);
  // Fail closed: no enrolment, session or scope source is approved, so none is current.
  const outcome = evaluateBiometricMatch({
    matched: dto.matched,
    enrolmentActive: false,
    sessionActive: false,
    scopeCurrent: false,
    payload: { ...dto },
  });
  return {
    commits_attendance: outcome.commitsAttendance,
    retain_evidence: outcome.retainEvidence,
    reject: outcome.reject,
    reason: outcome.reason,
  };
}
