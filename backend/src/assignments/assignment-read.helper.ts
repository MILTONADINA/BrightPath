import { requireActorId } from '../common/require-actor-id';
import { Prisma } from '@prisma/client';
import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveSubmissionsInclude,
  isAssignmentStaff,
} from './assignment-submissions-scope.helper';
import {
  ASSIGNMENT_READ_CAPABILITY_ROLES,
  assignmentListScopeWhere,
  resolveScopedAssignmentTarget,
  scopedAssignmentIdentityWhere,
} from './assignment-organization-scope.helper';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { exhaustAssignmentCursorPages } from './assignment-complete-read.helper';
import {
  LMS_ASSIGNMENT_METADATA_SELECT,
  requireAssignmentMetadataSchema,
} from './assignment-pending-schema.helper';
import type { SignEvidenceDownload } from '../files/file-evidence-links.helper';
import { evidenceFileViews } from './assignment-evidence.helper';

export interface AssignmentListPage {
  limit?: number;
  after?: string;
}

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
  userId?: string,
  page?: AssignmentListPage,
) {
  const where: Prisma.lms_assignmentsWhereInput = {
    tenant_id: tenantId,
    ...(await assignmentListScopeWhere(
      prisma,
      tenantId,
      requireActorId(userId),
      roles ?? [],
    )),
  };

  if (courseId) where.course_id = courseId;
  if (classId) where.class_id = classId;
  if (termId) where.term_id = termId;
  if (status === 'published') where.is_published = true;
  else if (status === 'draft') where.is_published = false;
  const limit = Math.min(Math.max(page?.limit ?? 100, 1), 100);
  const assignments = await requireAssignmentMetadataSchema(() =>
    prisma.lms_assignments.findMany({
      where,
      select: {
        ...LMS_ASSIGNMENT_METADATA_SELECT,
        courses: true,
        classes: true,
        terms: true,
        users: { select: { id: true, first_name: true, last_name: true } }, // Created by
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      ...(page ? createdAtCursorArgs(decodeCreatedAtCursor(page.after)) : {}),
      take: page ? limit + 1 : 100,
    }),
  );

  const mapped = assignments.map((a) => ({
    ...a,
    status: a.is_published ? 'published' : 'draft', // Map back
    created_by_profile: a.users
      ? {
          id: a.users.id,
          full_name: `${a.users.first_name} ${a.users.last_name}`,
        }
      : null,
  }));
  if (!page) return mapped;
  const total = await prisma.lms_assignments.count({ where });
  return toCursorPage(mapped, limit, total);
}

export async function findAssignmentById(
  prisma: PrismaService,
  sign: SignEvidenceDownload,
  id: string,
  tenantId: string,
  userId?: string,
  roles?: string[],
) {
  let target;
  try {
    target = await resolveScopedAssignmentTarget(
      prisma,
      tenantId,
      id,
      requireActorId(userId),
      roles ?? [],
      ASSIGNMENT_READ_CAPABILITY_ROLES,
    );
  } catch (error) {
    if (error instanceof NotFoundException) return null;
    throw error;
  }
  // Object-level auth: scope embedded submissions to the caller (student sees own; graders all).
  const subs = await resolveSubmissionsInclude(
    prisma,
    tenantId,
    id,
    userId,
    target.effectiveRoles,
  );
  const assignment = await requireAssignmentMetadataSchema(() =>
    prisma.lms_assignments.findFirst({
      where: scopedAssignmentIdentityWhere(target, tenantId),
      select: {
        ...LMS_ASSIGNMENT_METADATA_SELECT,
        courses: true,
        classes: true,
        terms: true,
        users: { select: { id: true, first_name: true, last_name: true } },
        assignment_submissions: subs,
      },
    }),
  );

  if (!assignment) return null;
  // Draft-hide (mirrors findAll): non-staff can't read an unpublished one by id.
  if (!isAssignmentStaff(target.effectiveRoles) && !assignment.is_published)
    return null;
  const files = await exhaustAssignmentCursorPages(
    (page) =>
      prisma.assignment_files.findMany({
        // prisma-scan-allow-unbounded: `...page` supplies take:1000 plus a
        // stable id cursor; detail reads must exhaust every attachment or
        // fail visibly at the shared materialization ceiling.
        where: { tenant_id: tenantId, assignment_id: assignment.id },
        orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
        select: {
          id: true,
          file_name: true,
          file_path: true,
          file_size: true,
          mime_type: true,
        },
        ...page,
      }),
    () => 1,
  );
  return {
    ...assignment,
    status: assignment.is_published ? 'published' : 'draft',
    created_by_profile: assignment.users
      ? {
          id: assignment.users.id,
          full_name: `${assignment.users.first_name} ${assignment.users.last_name}`,
        }
      : null,
    // INV-STORAGE-006: the parent assignment is authorized above; each file
    // gets a capability only when its canonical record is usable and bound
    // here (or it is a legacy object) — never the stored provider path.
    files: await evidenceFileViews(
      prisma,
      sign,
      tenantId,
      'assignment',
      files.map((file) => ({ ...file, parentId: assignment.id })),
    ),
  };
}
