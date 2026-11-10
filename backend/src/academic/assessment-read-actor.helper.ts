import { ForbiddenException } from '@nestjs/common';
import { requireActorId } from '../common/require-actor-id';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  academicNotFound,
  ACADEMIC_POLICY_ROLES,
  type AcademicRequest,
  hasLiveSubjectCohortAssignment,
} from './academic-structure.helper';

/**
 * FR-004 (Data Ownership & Isolation, feature 02): who may read which assessment definitions.
 * Policy-publish roles (admin, principal, deputy principal) read every definition of a school
 * they hold a row for (a row with no school is tenant-wide and covers each school). Every other
 * definer reads only the definitions of the subject/cohort pairs they are assigned to in that school.
 */

/** The caller of a definition read: identity and every (role, school) row the caller holds. */
export interface AssessmentReadActor {
  actorId: string;
  roleRows: ActorRoleRow[];
}

export interface AssignedDefinitionPair {
  subject_id: string;
  cohort_id: string;
}

export function assessmentReadActor(req: AcademicRequest): AssessmentReadActor {
  return {
    actorId: requireActorId(req.user.sub),
    roleRows: req.roleRows ?? [],
  };
}

/** School-wide read: a policy-publish role row that covers this school. */
export function isSchoolWideReader(
  actor: AssessmentReadActor,
  organizationId: string,
): boolean {
  return actor.roleRows.some(
    (row) =>
      (!row.organization_id || row.organization_id === organizationId) &&
      (ACADEMIC_POLICY_ROLES as readonly string[]).includes(row.role),
  );
}

/**
 * The actor's assigned subject/cohort pairs in one school. Predicates tenant, actor and the
 * cohort's own school (Prisma runs as service_role and bypasses RLS).
 */
/** Upper bound on one teacher's subject/cohort assignments in one school. */
export const TEACHER_ASSIGNMENT_LIMIT = 1000;

export async function assignedDefinitionPairs(
  prisma: Pick<PrismaService, 'class_subjects'>,
  tenantId: string,
  organizationId: string,
  actorId: string,
): Promise<AssignedDefinitionPair[]> {
  const rows = await prisma.class_subjects.findMany({
    where: {
      tenant_id: tenantId,
      teacher_id: actorId,
      class_sections: {
        tenant_id: tenantId,
        classes: { organization_id: organizationId, tenant_id: tenantId },
      },
    },
    select: {
      subject_id: true,
      class_sections: { select: { class_id: true } },
    },
    // Bounded, and still fail closed: membership needs the complete assignment
    // set, so more than the limit refuses the read instead of truncating it.
    take: TEACHER_ASSIGNMENT_LIMIT + 1,
  });
  if (rows.length > TEACHER_ASSIGNMENT_LIMIT) {
    throw new ForbiddenException(
      'Teacher assignment set exceeds the checkable limit',
    );
  }
  return rows.flatMap((row) =>
    row.class_sections.class_id
      ? [{ subject_id: row.subject_id, cohort_id: row.class_sections.class_id }]
      : [],
  );
}

/**
 * A definition is readable by a school-wide reader of its school, or by an assigned definer of
 * its subject and cohort. Anything else answers the identical not-found body.
 */
export async function assertDefinitionReadable(
  prisma: Pick<PrismaService, 'class_subjects' | 'terms'>,
  tenantId: string,
  definition: {
    organization_id: string;
    subject_id: string;
    cohort_id: string;
    period_id: string;
  },
  actor: AssessmentReadActor,
): Promise<void> {
  if (isSchoolWideReader(actor, definition.organization_id)) return;
  const assigned = await hasLiveSubjectCohortAssignment(
    prisma,
    tenantId,
    actor.actorId,
    definition.cohort_id,
    definition.subject_id,
    definition.organization_id,
    definition.period_id,
  );
  if (!assigned) throw academicNotFound();
}
