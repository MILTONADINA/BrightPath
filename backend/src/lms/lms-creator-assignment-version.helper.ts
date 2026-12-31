import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { resolveActorRoleRows } from '../common/organization-scope.helper';
import { LMS_ASSIGNMENT_AUTHOR_ROLES } from './lms-access-roles';
import {
  effectiveRolesInSchool,
  type LmsAssignmentAnchor,
} from './lms-assignment-anchor.helper';
import { liveAssignmentOnly } from '../teacher/teaching-assignee.helper';

/**
 * The creator's staff-assignment version (US-65.1, FR-003): a digest of the current
 * teaching-assignment rows that give the creator authority over the anchor. It is
 * stored on the assignment at creation and recomputed at publication, so a creator
 * whose assignment was revoked or reassigned in between is stale and cannot publish.
 * A creator with no teaching row (tenant-wide office holders) binds to the sorted
 * role set that authorized the call instead, so a role change also makes it stale.
 */
export async function resolveCreatorAssignmentVersion(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  anchor: LmsAssignmentAnchor,
  effectiveRoles: readonly string[],
): Promise<string> {
  const parts: string[] = [];
  if (anchor.kind === 'class_subject') {
    const today = await startOfTenantLocalDay(prisma, tenantId);
    const rows = await prisma.class_subjects.findMany({
      where: {
        tenant_id: tenantId,
        subject_id: anchor.subject_id,
        teacher_id: userId,
        ...(await liveAssignmentOnly(prisma, tenantId, userId)),
        class_sections: { class_id: anchor.class_id },
        OR: [{ effective_to: null }, { effective_to: { gte: today } }],
      },
      select: { id: true, updated_at: true, effective_to: true },
      orderBy: { id: 'asc' },
      take: 100,
    });
    for (const row of rows) {
      parts.push(
        `${row.id}:${row.updated_at?.toISOString() ?? ''}:${
          row.effective_to?.toISOString() ?? ''
        }`,
      );
    }
  }
  if (parts.length === 0) {
    return `roles:${[...effectiveRoles].sort().join(',')}`;
  }
  const digest = createHash('sha256').update(parts.join('|')).digest('hex');
  return `staff:${digest.slice(0, 32)}`;
}

/**
 * Recompute the version for the assignment's creator from live data, to compare with the
 * stored one at publication. A creator whose role rows were revoked or whose teaching row
 * moved yields a different value, so the draft stays a draft (ASSIGNMENT_CREATOR_STALE).
 */
export async function currentCreatorAssignmentVersion(
  prisma: PrismaService,
  tenantId: string,
  assignment: {
    created_by: string;
    organization_id: string | null;
    course_offering_id: string | null;
    class_id: string | null;
    subject_id: string | null;
  },
): Promise<string> {
  const anchor: LmsAssignmentAnchor =
    assignment.class_id && assignment.subject_id
      ? {
          kind: 'class_subject',
          class_id: assignment.class_id,
          subject_id: assignment.subject_id,
        }
      : {
          kind: 'course_offering',
          course_offering_id: assignment.course_offering_id ?? '',
        };
  const rows = await resolveActorRoleRows(
    prisma,
    tenantId,
    assignment.created_by,
  );
  return resolveCreatorAssignmentVersion(
    prisma,
    tenantId,
    assignment.created_by,
    anchor,
    effectiveRolesInSchool(
      rows,
      LMS_ASSIGNMENT_AUTHOR_ROLES,
      assignment.organization_id,
    ),
  );
}
