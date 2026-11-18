import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { assertStudentInTenant } from '../../counseling/counseling.helpers';
import { INSTITUTION_STAFF_ROLES } from './institution-learner-scope.helper';
import { assertStudentReachableByActor } from './student-school-access.helper';

// KCPE progress rows key on students.id (students.profile_id → profiles.id),
// NOT the auth/profiles id (req.user.sub). These helpers resolve the caller's
// own students.id so the raw auth id is never (mis)used as a student_id.

// Sentinel scopes an embed to "no rows" when the caller has no students row
// (e.g. a staff/teacher viewing modules) — matches no real UUID → empty embed.
export const NO_STUDENT_ID = '00000000-0000-0000-0000-000000000000';

// Read path: returns null when the caller has no students row.
export async function resolveCallerStudentId(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
): Promise<string | null> {
  const student = await prisma.students.findFirst({
    where: { profile_id: userId, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
  });
  return student?.id ?? null;
}

// Write path: throws when the caller has no students row, rather than writing
// the auth id as student_id (which would violate the FK → 500).
export async function requireCallerStudentId(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
): Promise<string> {
  const id = await resolveCallerStudentId(prisma, userId, tenantId);
  if (!id)
    throw new NotFoundException('Student record not found for this user');
  return id;
}

// Resolve the students.id a KCPE-progress upsert must target. A supplied id is
// cross-tenant + horizontal-IDOR guarded (a STUDENT may touch only their own
// record); when omitted, the caller upserts their OWN record, so resolve their
// students.id and 404 if they have none — never fall back to the auth id.
export async function resolveProgressStudentId(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
  suppliedStudentId: string | undefined,
  roles?: string[],
): Promise<string> {
  if (suppliedStudentId) {
    await assertStudentInTenant(prisma, tenantId, suppliedStudentId);
    // SEC-F8-SIB: a learner reaches only their own row; staff only a learner
    // of their own school (ADR-006), never any in-tenant learner.
    await assertStudentReachableByActor(
      prisma,
      tenantId,
      userId,
      suppliedStudentId,
      INSTITUTION_STAFF_ROLES,
      roles,
    );
    return suppliedStudentId;
  }
  return requireCallerStudentId(prisma, userId, tenantId);
}
