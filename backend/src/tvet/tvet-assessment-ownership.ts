import { ForbiddenException } from '@nestjs/common';

/**
 * Object-level authorization for TVET competency-assessment writes (update).
 *
 * The @Roles gate lets any TEACHER hit PATCH /tvet/assessments/:id; it does NOT
 * bind a teacher to the assessments they authored, so without this check any
 * teacher could override a peer's competency result. Unlike a regular
 * (class/subject) assessment, a competency assessment has no teaching-assignment
 * dimension — ownership is the assessor themselves. The create path stamps
 * `assessor_id = req.user.sub`, so a plain teacher may only mutate a row whose
 * `assessor_id` equals their own user id. Privileged roles
 * (admin/principal/HOD/exam_officer/…) bypass. Mirrors the regular-assessments
 * `assessment-ownership` precedent, keyed on assessor_id instead.
 */

const PRIVILEGED_ASSESSMENT_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'deputy_principal',
  'owner',
  'org_admin',
  'platform_admin',
  'hod',
  'hod_tvet',
  'exam_officer',
];

function isPrivileged(roles?: string[]): boolean {
  return (roles ?? []).some((r) => PRIVILEGED_ASSESSMENT_ROLES.includes(r));
}

/** Caller identity for object-level (assessor) authorization. */
export interface CompetencyAssessmentCaller {
  userId: string;
  roles?: string[];
}

/**
 * Throw unless the (optional) caller may mutate this competency assessment.
 * No-op when `caller` is undefined (internal callers that already authorized).
 * Privileged roles bypass; a plain teacher must be the assessment's assessor.
 * The assessment row is already confirmed tenant-owned by the service.
 */
export function assertCallerCanMutateCompetencyAssessment(
  assessment: { assessor_id: string | null },
  caller?: CompetencyAssessmentCaller,
): void {
  if (!caller || isPrivileged(caller.roles)) return;
  if (!assessment.assessor_id || assessment.assessor_id !== caller.userId) {
    throw new ForbiddenException(
      'You can only modify a competency assessment you assessed',
    );
  }
}
