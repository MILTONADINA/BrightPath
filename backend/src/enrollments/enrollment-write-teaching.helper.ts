import type { PrismaService } from '../prisma/prisma.service';
import { normalizeRole } from '../auth/app-roles';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireRequestUserId } from '../common/guards/request-user-id';
import {
  TEACHER_BOUND_ROLES,
  sectionReadRelationshipHolds,
  studentReadRelationshipHolds,
} from '../common/guards/student-read-relationship';

/**
 * True when the caller holds at least one route-authorizing role row of a
 * teacher-bound role (teacher, class teacher). Only such callers need a
 * teaching relationship proved on a write; school-wide callers keep the school
 * scope the guard already applies.
 */
export function holdsTeacherBoundRow(
  req: Pick<RoleScopedRequest, 'authorizedRoleRows'>,
): boolean {
  return (req.authorizedRoleRows ?? []).some((row) => {
    const role = normalizeRole(row.role);
    return role !== null && TEACHER_BOUND_ROLES.has(role);
  });
}

/**
 * INV-AUTHZ-007: every student a write names must satisfy the same
 * relationship the by-id read requires (`studentReadRelationshipHolds`). A
 * school-wide reader passes; a teacher-bound reader must teach the student.
 * Fails closed: a student the reader cannot be shown to teach is refused.
 */
export async function teachingRelationshipHolds(
  prisma: PrismaService,
  req: RoleScopedRequest,
  tenantId: string,
  students: readonly { id: string; organization_id: string }[],
): Promise<boolean> {
  const actor = {
    tenantId,
    userId: requireRequestUserId(req),
    authorizedRoleRows: req.authorizedRoleRows,
  };
  for (const student of students) {
    if (!(await studentReadRelationshipHolds(prisma, actor, student))) {
      return false;
    }
  }
  return true;
}

/**
 * INV-AUTHZ-007, section half: a write that names target sections must prove
 * the same section relationship the roster read requires (sectionReadRelationshipHolds).
 * A section with no class, or of another tenant, is refused for a teacher-bound caller.
 */
export async function sectionsTeachingRelationshipHolds(
  prisma: PrismaService,
  req: RoleScopedRequest,
  tenantId: string,
  sections: readonly {
    id: string;
    classes: { tenant_id: string; organization_id: string } | null;
  }[],
): Promise<boolean> {
  const actor = {
    tenantId,
    userId: requireRequestUserId(req),
    authorizedRoleRows: req.authorizedRoleRows,
  };
  for (const section of sections) {
    if (!section.classes || section.classes.tenant_id !== tenantId) {
      return false;
    }
    const holds = await sectionReadRelationshipHolds(prisma, actor, {
      id: section.id,
      organization_id: section.classes.organization_id,
    });
    if (!holds) return false;
  }
  return true;
}
