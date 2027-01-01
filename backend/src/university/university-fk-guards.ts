import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * R14-02 (sibling): assert a client-supplied dean_id (a staff FK on faculties)
 * belongs to the caller's tenant. dean_id targets the global staff table, which
 * Prisma reads with the DB role that bypasses RLS, so an unvalidated value
 * pointed at a foreign tenant's staff would leak that staff member's first/last
 * name via the eager staff.users join in getFaculties/getFacultyById. A
 * null/undefined dean is allowed (no dean / clears the dean).
 *
 * Shared by UniversityFacultyCreateService (createFaculty) and
 * UniversityFacultyService (updateFaculty) so the guard lives in one place and
 * neither service grows past the backend god-file limit.
 */
export async function assertDeanInTenant(
  prisma: Pick<PrismaService, 'staff'>,
  tenantId: string,
  deanId?: string | null,
  organizationId?: string,
): Promise<void> {
  if (!deanId) return;
  const dean = await prisma.staff.findFirst({
    where: {
      id: deanId,
      tenant_id: tenantId,
      ...(organizationId ? { organization_id: organizationId } : {}),
      deleted_at: null,
      employment_status: { in: ['active', 'probation', 'on_leave'] },
    },
    select: { id: true },
  });
  if (!dean) throw new NotFoundException('Dean not found');
}

/**
 * R35-01: assert a client-supplied instructor_id (a public_users FK on
 * course_sections) belongs to the caller's tenant. instructor_id targets the
 * global users table, which Prisma reads with the DB role that bypasses RLS,
 * so an unvalidated value pointed at a foreign tenant's user would leak that
 * user's email via the eager users.email join in getDeanCourseSections
 * (GET /university/dean/sections). profiles.id == public_users.id (the FK
 * target) and profiles carries tenant_id. A null/undefined instructor is
 * allowed (unassign / clears the instructor).
 *
 * Used by UniversityChairSectionsService (updateSection) — the sole
 * instructor_id write path — so the guard lives next to assertDeanInTenant.
 */
export async function assertInstructorInOrganization(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  instructorId?: string | null,
): Promise<void> {
  if (!instructorId) return;
  const instructor = await prisma.staff.findFirst({
    where: {
      user_id: instructorId,
      tenant_id: tenantId,
      organization_id: organizationId,
      deleted_at: null,
      employment_status: { in: ['active', 'probation', 'on_leave'] },
    },
    select: { id: true },
  });
  if (!instructor) throw new NotFoundException('Instructor not found');
  const teachingRole = await prisma.user_roles.findFirst({
    where: {
      user_id: instructorId,
      tenant_id: tenantId,
      OR: [{ organization_id: organizationId }, { organization_id: null }],
      role: {
        in: [
          'teacher',
          'lecturer',
          'professor',
          'associate_professor',
          'senior_lecturer',
          'assistant_lecturer',
          'tutorial_assistant',
        ],
      },
    },
    select: { id: true },
  });
  if (!teachingRole) throw new NotFoundException('Instructor not found');
}
