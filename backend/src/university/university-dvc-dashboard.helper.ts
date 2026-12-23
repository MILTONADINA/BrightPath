import type { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { withProgrammeNamesInForce } from './university-programme-in-force.helper';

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
    student_program_enrollments: {
      tenant_id: tenantId,
      students: { tenant_id: tenantId, ...organization },
    },
  };
  const thesisWhere = {
    tenant_id: tenantId,
    students: { tenant_id: tenantId, ...organization },
  };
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
    prisma.thesis_submissions.count({ where: thesisWhere }),
    prisma.research_projects.count({
      where: {
        ...researchWhere,
        status: { in: ['pending', 'submitted', 'under_review'] },
      },
    }),
    prisma.thesis_submissions.count({
      where: {
        ...thesisWhere,
        status: { in: ['pending', 'submitted', 'under_review'] },
      },
    }),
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
  const organization = organizationWhere(context);
  const institutionalReader = context.roleRows.some((row) =>
    ['admin', 'vice_chancellor', 'deputy_vice_chancellor', 'dean'].includes(
      row.role,
    ),
  );
  const projects = await prisma.research_projects.findMany({
    where: {
      tenant_id: tenantId,
      student_program_enrollments: {
        tenant_id: tenantId,
        students: { tenant_id: tenantId, ...organization },
      },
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

export async function universityThesisSubmissions(
  prisma: PrismaService,
  context: UniversityAuthorizationContext,
) {
  const { tenantId } = context;
  const rows = await prisma.thesis_submissions.findMany({
    where: {
      tenant_id: tenantId,
      students: { tenant_id: tenantId, ...organizationWhere(context) },
    },
    include: {
      students: { select: { first_name: true, last_name: true } },
      academic_programs: {
        select: {
          name: true,
          academic_departments: {
            select: { faculties: { select: { organization_id: true } } },
          },
        },
      },
    },
    orderBy: { created_at: 'desc' },
    take: 100,
  });
  return withProgrammeNamesInForce(prisma, tenantId, rows);
}
