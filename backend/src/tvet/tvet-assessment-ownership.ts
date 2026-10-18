import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * Object-level authorization for TVET competency-assessment writes (update).
 *
 * The @Roles gate lets any TEACHER hit PATCH /tvet/assessments/:id; it does NOT
 * bind a teacher to the assessments they authored, so without this check any
 * teacher could override a peer's competency result. Unlike a regular
 * (class/subject) assessment, a competency assessment has no teaching-assignment
 * dimension — ownership is the assessor themselves. `assessor_id` FKs staff.id,
 * so the create path stamps the caller's staff.id (resolved below) and a plain
 * teacher may only mutate a row whose `assessor_id` equals their own staff.id.
 * Privileged roles (admin/principal/HOD/exam_officer/…) bypass. Mirrors the
 * regular-assessments `assessment-ownership` precedent, keyed on assessor_id.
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
  /** Auth user id used to resolve the authorizing role row and its school. */
  actorUserId?: string;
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

/**
 * Resolve the caller's staff.id from their auth user id (req.user.sub ===
 * staff.user_id). competency_assessments.assessor_id FKs staff.id — NOT
 * users.id — so both attribution (create) and the ownership compare (update)
 * must key on staff.id. Returns null when the user has no live staff profile in
 * the tenant. Tenant-scoped so a foreign staff row can never be resolved.
 */
export async function resolveAssessorStaffId(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
): Promise<string | null> {
  const staff = await prisma.staff.findFirst({
    where: { user_id: userId, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
  });
  return staff?.id ?? null;
}

/** As `resolveAssessorStaffId` but throws when the caller has no staff row —
 * used by the create path where assessor_id is a required FK to staff.id. */
export async function requireAssessorStaffId(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
): Promise<string> {
  const id = await resolveAssessorStaffId(prisma, userId, tenantId);
  if (!id)
    throw new NotFoundException('No staff profile found for the current user');
  return id;
}
