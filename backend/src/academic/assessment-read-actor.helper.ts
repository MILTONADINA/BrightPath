import { ForbiddenException } from '@nestjs/common';
import { requireActorId } from '../common/require-actor-id';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { RoleCapability } from '../auth/role-grants/first-school-role.catalogue';
import type { SchoolCapabilityGrant } from '../auth/role-grants/school-capability-grants.helper';
import {
  academicNotFound,
  ACADEMIC_POLICY_ROLES,
  type AcademicRequest,
  hasLiveSubjectCohortAssignment,
} from './academic-structure.helper';
import {
  liveAssignmentOnly,
  type AssignmentReaderClient,
} from '../teacher/teaching-assignee.helper';

/**
 * FR-004 (Data Ownership & Isolation, feature 02): who may read which assessment definitions.
 * Policy-publish roles (admin, principal, deputy principal) read every definition of a school
 * they hold a row for (a row with no school is tenant-wide and covers each school). Every other
 * definer reads only the definitions of the subject/cohort pairs they are assigned to in that school.
 * On the grant-admitted routes (@SkipRoles + SchoolCapabilityGuard) roleRows is empty by design:
 * there the capability grant is what the school delegated for that leaf, so a school where the
 * caller holds the leaf-wide capability (BP-ASSESSMENT-DEFINE-001, BP-ASSESSMENT-POLICY-001) is a
 * school-wide read, while a teacher admitted through BP-GRADE-DRAFT-001 keeps the assigned
 * subject/cohort predicate (spec: "Staff read policy versions and assessment definitions for
 * their school leaf; teachers read definitions for their assigned subject/cohort").
 */

/** The caller of a definition read: identity and every (role, school) row the caller holds. */
export interface AssessmentReadActor {
  actorId: string;
  roleRows: ActorRoleRow[];
  /** Leaf schools where the caller holds the capability grant that admitted this route. */
  grantedSchools?: readonly string[];
}

export interface AssignedDefinitionPair {
  subject_id: string;
  cohort_id: string;
}

/**
 * Admitting capabilities of the definition-read routes (feature-02 lines 154 and 155).
 * A teacher grant carries BP-GRADE-DRAFT-001 and never BP-ASSESSMENT-DEFINE-001
 * (first-school-role.catalogue.ts ROLE_CAPABILITIES.teacher), so each route declares that
 * capability as well: drafting a grade means reading the bound definition of the assigned
 * subject/cohort. Because a teacher's grant is not leaf-wide (see below), line 122's read scope
 * still limits the teacher to the subject/cohort pairs assigned to them.
 */
export const DEFINITION_LIST_CAPABILITIES = [
  'BP-ASSESSMENT-DEFINE-001',
  'BP-GRADE-DRAFT-001',
] as const satisfies readonly RoleCapability[];

export const DEFINITION_PREVIEW_CAPABILITIES = [
  'BP-ASSESSMENT-POLICY-001',
  'BP-GRADE-DRAFT-001',
] as const satisfies readonly RoleCapability[];

/**
 * Admitting capabilities of the policy-version read routes (feature-02 lines 149 and 153).
 * Line 122 gives staff the policy versions of their school leaf, and a teacher grant carries
 * BP-GRADE-DRAFT-001 and never the policy capability (first-school-role.catalogue.ts), so both
 * routes declare it as well. A policy version has no subject/cohort, so the read scope is the
 * leaf itself and the guard narrows it to the schools that granted the capability.
 */
export const POLICY_READ_CAPABILITIES = [
  'BP-ASSESSMENT-POLICY-001',
  'BP-GRADE-DRAFT-001',
] as const satisfies readonly RoleCapability[];

/**
 * Capabilities whose grant delegates the whole definition-read surface of one leaf: the school
 * administrator's BP-ASSESSMENT-DEFINE-001 and the policy publisher's BP-ASSESSMENT-POLICY-001.
 * Any other admitting capability (BP-GRADE-DRAFT-001) leaves the assigned-pair predicate in force.
 */
const LEAF_WIDE_READ_CAPABILITIES: readonly string[] = [
  'BP-ASSESSMENT-DEFINE-001',
  'BP-ASSESSMENT-POLICY-001',
];

function leafWideReadSchools(
  grants: readonly SchoolCapabilityGrant[],
): string[] {
  return [
    ...new Set(
      grants
        .filter((grant) =>
          LEAF_WIDE_READ_CAPABILITIES.includes(grant.capability),
        )
        .map((grant) => grant.organizationId),
    ),
  ];
}

export function assessmentReadActor(req: AcademicRequest): AssessmentReadActor {
  const grants = req.schoolCapabilityGrants;
  return {
    actorId: requireActorId(req.user.sub),
    roleRows: req.roleRows ?? [],
    ...(grants && grants.length > 0
      ? { grantedSchools: leafWideReadSchools(grants) }
      : {}),
  };
}

/** School-wide read: a policy-publish role row that covers this school, or the grant itself. */
export function isSchoolWideReader(
  actor: AssessmentReadActor,
  organizationId: string,
): boolean {
  if (actor.grantedSchools?.includes(organizationId)) return true;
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
  prisma: Pick<PrismaService, 'class_subjects'> & AssignmentReaderClient,
  tenantId: string,
  organizationId: string,
  actorId: string,
): Promise<AssignedDefinitionPair[]> {
  const rows = await prisma.class_subjects.findMany({
    where: {
      tenant_id: tenantId,
      teacher_id: actorId,
      ...(await liveAssignmentOnly(prisma, tenantId, actorId)),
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
  prisma: Pick<PrismaService, 'class_subjects' | 'terms'> &
    AssignmentReaderClient,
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
