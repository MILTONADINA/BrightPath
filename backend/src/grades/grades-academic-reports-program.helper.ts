import { PrismaService } from '../prisma/prisma.service';
import { exhaustIdCursorPages } from './grades-complete-read.helper';
import { resolveActorCapabilityOrganizationScope } from '../common/organization-scope.helper';
import { ProgramRequirementRow } from './grades-academic-reports.types';

export async function buildProgramRequirements(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
  programId?: string,
): Promise<ProgramRequirementRow[]> {
  const organizationScope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    userId,
    [
      'teacher',
      'admin',
      'principal',
      'hod',
      'registrar',
      'director_of_studies',
    ],
  );
  const programOrganizationWhere = organizationScope.tenantWide
    ? {}
    : { organization_id: { in: organizationScope.organizationIds } };
  const filterId =
    programId &&
    (await prisma.programs.findFirst({
      where: {
        id: programId,
        tenant_id: tenantId,
        ...programOrganizationWhere,
      },
      select: { id: true },
    }))
      ? programId
      : undefined;
  const programs = await exhaustIdCursorPages((page) =>
    prisma.programs.findMany({
      // prisma-scan-allow-unbounded: page always supplies take:500 + id cursor.
      where: {
        tenant_id: tenantId,
        ...programOrganizationWhere,
        ...(filterId ? { id: filterId } : {}),
      },
      select: {
        id: true,
        program_name: true,
        program_type: true,
        credit_hours_required: true,
      },
      ...page,
    }),
  );
  const programCourses = programs.length
    ? await exhaustIdCursorPages(
        (page) =>
          prisma.program_courses.findMany({
            // prisma-scan-allow-unbounded: page always supplies take:500 + id cursor.
            where: {
              tenant_id: tenantId,
              program_id: { in: programs.map((program) => program.id) },
              programs: {
                is: {
                  tenant_id: tenantId,
                  ...programOrganizationWhere,
                },
              },
              courses: { is: { tenant_id: tenantId } },
            },
            select: {
              id: true,
              program_id: true,
              is_core: true,
              courses: { select: { course_code: true } },
            },
            ...page,
          }),
        (row) => Number(Boolean(row.courses)),
      )
    : [];
  const coursesByProgram = new Map<string, typeof programCourses>();
  for (const course of programCourses) {
    const rows = coursesByProgram.get(course.program_id) ?? [];
    rows.push(course);
    coursesByProgram.set(course.program_id, rows);
  }
  return programs.map((p) => {
    const courses = coursesByProgram.get(p.id) ?? [];
    return {
      id: p.id,
      program_id: p.id,
      program_name: p.program_name,
      category: p.program_type ?? 'General',
      min_credits: p.credit_hours_required ?? 0,
      required_courses: courses
        .filter((pc) => pc.is_core)
        .map((pc) => pc.courses.course_code),
      elective_courses: courses
        .filter((pc) => !pc.is_core)
        .map((pc) => pc.courses.course_code),
    };
  });
}
