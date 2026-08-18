import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveSubmissionsInclude,
  isAssignmentStaff,
} from './assignment-submissions-scope.helper';

/**
 * Read path for LMS assignments — the tenant-scoped list and single-row fetch
 * lifted verbatim out of AssignmentsService.findAll/findOne. Owns three
 * concerns that belong together: filter construction, the draft-visibility
 * gate, and the `status` / `created_by_profile` response shaping both endpoints
 * expose.
 *
 * Backend Prisma connects as service_role and BYPASSES RLS, so the explicit
 * `tenant_id` in every WHERE below is the only tenant isolation on this path.
 */
export async function listAssignments(
  prisma: PrismaService,
  tenantId: string,
  courseId?: string,
  classId?: string,
  termId?: string,
  status?: string,
  roles?: string[],
) {
  const where: Prisma.lms_assignmentsWhereInput = { tenant_id: tenantId };

  if (courseId) where.course_id = courseId;
  if (classId) where.class_id = classId;
  // termId is not a column on lms_assignments. status maps to is_published.
  if (status === 'published') where.is_published = true;
  else if (status === 'draft') where.is_published = false;
  // Hide drafts from non-staff (students/parents), after the status mapping.
  if (!isAssignmentStaff(roles)) where.is_published = true;

  const assignments = await prisma.lms_assignments.findMany({
    where,
    include: {
      courses: true,
      classes: true,
      users: { select: { id: true, first_name: true, last_name: true } }, // Created by
    },
    orderBy: { created_at: 'desc' },
    take: 100,
  });

  return assignments.map((a) => ({
    ...a,
    status: a.is_published ? 'published' : 'draft', // Map back
    created_by_profile: a.users
      ? {
          id: a.users.id,
          full_name: `${a.users.first_name} ${a.users.last_name}`,
        }
      : null,
  }));
}

export async function findAssignmentById(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  userId?: string,
  roles?: string[],
) {
  // Object-level auth: scope embedded submissions to the caller (student sees own; graders all).
  const subs = await resolveSubmissionsInclude(
    prisma,
    tenantId,
    id,
    userId,
    roles,
  );
  const assignment = await prisma.lms_assignments.findFirst({
    where: { id, tenant_id: tenantId },
    include: {
      courses: true,
      classes: true,
      users: { select: { id: true, first_name: true, last_name: true } },
      assignment_submissions: subs,
    },
  });

  if (!assignment) return null;
  // Draft-hide (mirrors findAll): non-staff can't read an unpublished one by id.
  if (!isAssignmentStaff(roles) && !assignment.is_published) return null;
  return {
    ...assignment,
    status: assignment.is_published ? 'published' : 'draft',
    created_by_profile: assignment.users
      ? {
          id: assignment.users.id,
          full_name: `${assignment.users.first_name} ${assignment.users.last_name}`,
        }
      : null,
  };
}
