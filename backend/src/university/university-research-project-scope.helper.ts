import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertScopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';

/**
 * BPB-RESEARCH-SUPERVISION FR-022 - the one place a research project is loaded
 * for a university write or read. The project carries no school column of its
 * own: its school is the programme of its enrolment. Every lookup predicates
 * the tenant on the project AND on the enrolment and programme, and the school
 * predicate follows the caller's organization scope. A project outside that
 * scope answers 404, never 403, so the existence of another school's project
 * is not disclosed.
 */
export interface ResearchProjectInScope {
  readonly id: string;
  readonly tenantId: string;
  readonly organizationId: string;
  readonly studentId: string;
  readonly supervisorId: string;
  readonly proposalVersion: number;
  readonly programId: string;
}

/**
 * The same rule for lists and counts, as the enrolment filter of a
 * research_projects query: a school-scoped caller is bounded by the school of
 * the project's current programme, never by the learner's school.
 */
export function researchEnrolmentInScope(
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  const enrolment = {
    tenant_id: tenantId,
    students: { tenant_id: tenantId },
  };
  return scope.tenantWide
    ? enrolment
    : {
        ...enrolment,
        programs: {
          tenant_id: tenantId,
          organization_id: { in: [...scope.organizationIds] },
        },
      };
}

export async function loadResearchProjectInScope(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  projectId: string,
): Promise<ResearchProjectInScope> {
  const schoolWhere = scope.tenantWide
    ? {}
    : { organization_id: { in: scope.organizationIds } };
  const project = await prisma.research_projects.findFirst({
    where: {
      id: projectId,
      tenant_id: tenantId,
      student_program_enrollments: {
        is: {
          tenant_id: tenantId,
          programs: { is: { tenant_id: tenantId, ...schoolWhere } },
        },
      },
    },
    select: {
      id: true,
      supervisor_id: true,
      proposal_version: true,
      student_program_enrollments: {
        select: {
          student_id: true,
          program_id: true,
          programs: { select: { organization_id: true } },
        },
      },
    },
  });
  const enrolment = project?.student_program_enrollments;
  if (!project || !enrolment) {
    throw new NotFoundException('Research project not found');
  }
  return {
    id: project.id,
    tenantId,
    organizationId: enrolment.programs.organization_id,
    studentId: enrolment.student_id,
    supervisorId: project.supervisor_id,
    proposalVersion: project.proposal_version,
    programId: enrolment.program_id,
  };
}

/**
 * The project for a caller, loaded inside tenant and school scope AND checked
 * against the caller's school authority. The one entry point for feature writes.
 */
export async function loadProjectForCaller(
  prisma: PrismaService,
  context: Pick<
    UniversityAuthorizationContext,
    'tenantId' | 'organizationScope'
  >,
  projectId: string,
): Promise<ResearchProjectInScope> {
  const project = await loadResearchProjectInScope(
    prisma,
    context.tenantId,
    context.organizationScope,
    projectId,
  );
  assertScopeCoversOrganization(
    context.organizationScope,
    project.organizationId,
    'that project school',
  );
  return project;
}
