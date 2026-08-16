import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  resolveRestrictedRoles,
  assertOwnStudentScope,
  isParentOrStudentOnly,
} from './secondary-university-idor-guard';

/**
 * R18-02: validate the client-supplied `patron_id` FK on a `student_clubs` write
 * (`patron_id` → staff) belongs to the caller's tenant BEFORE the row is
 * written.
 *
 * Prisma runs with the DB role that BYPASSES RLS and the DB FK constraint only
 * requires the staff row to exist in SOME tenant. Without this guard a tenant-A
 * caller could point `patron_id` at another tenant's staff member — the club
 * row is stamped tenant_id=A but references foreign staff. JssClubsService
 * .getClubs then eagerly `include: { staff: true }` with NO tenant predicate on
 * the join, leaking the foreign staff member's full PII (names, contact,
 * employment) back to tenant A. Mirrors the activities-sports coach_id guard
 * (R11) — and is a wider leak because getClubs returns the full staff row
 * (`staff: true`) rather than `staff: { select: { id } }`. A null/undefined
 * value clears the field and is allowed.
 *
 * Lives in its own file so JssClubsService stays under the backend god-file
 * line limit.
 */
export async function assertPatronInTenant(
  prisma: PrismaService,
  tenantId: string,
  patronId?: string | null,
): Promise<void> {
  if (!patronId) return;
  const staff = await prisma.staff.findFirst({
    where: { id: patronId, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
  });
  if (!staff) throw new NotFoundException('Club patron not found');
}

/**
 * Resolve the target `students.id` for a STUDENT-callable club join/leave write
 * with a horizontal-IDOR guard.
 *
 * `JoinClubDto`/`LeaveClubDto` carry an optional `student_id` that was only
 * tenant-validated downstream, so a STUDENT could supply a classmate's
 * `students.id` to forge or remove that peer's `club_memberships` row — these
 * routes have no ParentChildGuard. Resolve the caller's tenant-scoped roles and,
 * for a parent/student-only caller, assert the resolved `studentId` is their own
 * (or their child's) record. Staff short-circuit inside `assertOwnStudentScope`
 * but still get the tenant-existence 404 below. Mirrors
 * SecondaryUniversityService's `assertOwnStudentScope` usage; kept here so
 * JssClubsService stays under the backend god-file line limit.
 */
export async function resolveOwnedStudentId(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
  suppliedStudentId?: string,
): Promise<string> {
  const roles = await resolveRestrictedRoles(prisma, userId, tenantId);
  let studentId = suppliedStudentId;
  if (!studentId) {
    if (!isParentOrStudentOnly(roles) || !roles.includes('student')) {
      throw new BadRequestException('student_id is required for staff callers');
    }
    const ownStudent = await prisma.students.findFirst({
      where: { profile_id: userId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!ownStudent) throw new NotFoundException('Student not found');
    studentId = ownStudent.id;
  }
  await assertOwnStudentScope(prisma, userId, studentId, roles, tenantId);
  const student = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
  });
  if (!student) throw new NotFoundException('Student not found');
  return studentId;
}
