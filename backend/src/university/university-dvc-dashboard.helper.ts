import type { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { researchEnrolmentInScope } from './university-research-project-scope.helper';
import { countTheses, findTheses } from './university-thesis-read.helper';

function organizationWhere(context: UniversityAuthorizationContext) {
  return context.organizationScope.tenantWide
    ? {}
    : {
        organization_id: {
          in: context.organizationScope.organizationIds,
        },
      };
}

export async function universityDvcStats(
  prisma: PrismaService,
  context: UniversityAuthorizationContext,
) {
  const { tenantId } = context;
  const organization = organizationWhere(context);
  const researchWhere = {
    tenant_id: tenantId,
    student_program_enrollments: researchEnrolmentInScope(
      tenantId,
      context.organizationScope,
    ),
  };
  const theses = { tenantId, scope: context.organizationScope };
  const [
    faculties,
    departments,
    research,
    thesis,
    pendingResearch,
    pendingTheses,
  ] = await Promise.all([
    prisma.faculties.count({ where: { tenant_id: tenantId, ...organization } }),
    prisma.academic_departments.count({
      where: {
        tenant_id: tenantId,
        faculties: { tenant_id: tenantId, ...organization },
      },
    }),
    prisma.research_projects.count({ where: researchWhere }),
    countTheses(prisma, theses),
    prisma.research_projects.count({
      where: {
        ...researchWhere,
        status: { in: ['pending', 'submitted', 'under_review'] },
      },
    }),
    countTheses(prisma, { ...theses, pendingOnly: true }),
  ]);
  return {
    faculties,
    departments,
    researchProjects: research,
    thesisSubmissions: thesis,
    pendingResearch,
    pendingTheses,
  };
}

export async function universityResearchProjects(
  prisma: PrismaService,
  context: UniversityAuthorizationContext,
) {
  const { tenantId, userId } = context;
  const institutionalReader = context.roleRows.some((row) =>
    ['admin', 'vice_chancellor', 'deputy_vice_chancellor', 'dean'].includes(
      row.role,
    ),
  );
  const projects = await prisma.research_projects.findMany({
    where: {
      tenant_id: tenantId,
      student_program_enrollments: researchEnrolmentInScope(
        tenantId,
        context.organizationScope,
      ),
      ...(!institutionalReader
        ? {
            OR: [
              {
                staff_research_projects_supervisor_idTostaff: {
                  user_id: userId,
                },
              },
              {
                staff_research_projects_co_supervisor_idTostaff: {
                  user_id: userId,
                },
              },
            ],
          }
        : {}),
    },
    orderBy: { created_at: 'desc' },
    take: 10,
    select: {
      id: true,
      title: true,
      status: true,
      proposal_date: true,
      submission_date: true,
    },
  });
  return projects.map((project) => ({
    ...project,
    start_date: project.proposal_date,
    end_date: project.submission_date,
    funding_amount: 0,
  }));
}

export function universityThesisSubmissions(
  prisma: PrismaService,
  context: UniversityAuthorizationContext,
) {
  const { tenantId, organizationScope } = context;
  return findTheses(
    prisma,
    { tenantId, scope: organizationScope },
    { skip: 0, take: 100 },
  );
}
