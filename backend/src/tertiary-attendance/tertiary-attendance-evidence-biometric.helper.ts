import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { TertiaryAttendanceAdmissionService } from './tertiary-attendance-admission.service';
import { evaluateBiometricMatch } from './tertiary-attendance-biometric.helper';
import {
  assertBiometricActivation,
  EVIDENCE_OPS,
  requireEvidenceIdempotencyKey,
  type EvidenceActor,
} from './tertiary-attendance-evidence-flow.helper';
import type {
  TertiaryAttendanceBiometricEnrolmentDto,
  TertiaryAttendanceBiometricMatchDto,
  TertiaryAttendanceBiometricMatchViewDto,
} from './dto/evidence-biometric.dto';

/** FR-009: always denied while any prerequisite is unapproved (TertiaryAttendanceEvidenceService). */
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
    // Reached only after every prerequisite is approved; no template-custody adapter exists.
    throw new DomainException(
      ErrorCode.TERTIARY_ATTENDANCE_DISABLED,
      'Biometric enrolment has no approved custody adapter',
    );
  });
}

/** FR-009: a match is separate evidence; it never commits attendance (TertiaryAttendanceEvidenceService). */
export function matchBiometricEvidence(
  admission: TertiaryAttendanceAdmissionService,
  actor: EvidenceActor,
  dto: TertiaryAttendanceBiometricMatchDto,
  key?: string,
): Promise<TertiaryAttendanceBiometricMatchViewDto> {
  // A refusal thrown inside the executor surfaces as a rejection.
  return new Promise((resolve) =>
    resolve(matchBiometricView(admission, actor, dto, key)),
  );
}

function matchBiometricView(
  admission: TertiaryAttendanceAdmissionService,
  actor: EvidenceActor,
  dto: TertiaryAttendanceBiometricMatchDto,
  key?: string,
): TertiaryAttendanceBiometricMatchViewDto {
  admission.assertAdmitted(EVIDENCE_OPS.biometric, {
    method: 'biometric',
    roles: actor.roles,
  });
  requireEvidenceIdempotencyKey(key);
  assertBiometricActivation();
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
