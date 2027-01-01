import type { Prisma } from '@prisma/client';

/** Semester numbering is tenant-wide; only the publication link assigns a school. */
export async function schoolSemester(
  tx: Pick<Prisma.TransactionClient, 'tertiary_semester_links'>,
  tenant_id: string,
  organization_id: string | null | undefined,
  semester_id: string | undefined,
): Promise<boolean> {
  if (!tenant_id || !organization_id || !semester_id) return false;
  return Boolean(
    await tx.tertiary_semester_links.findFirst({
      where: { tenant_id, organization_id, semester_id },
      select: { semester_id: true },
    }),
  );
}

/** Tenant-wide exams and the unique per-year number allocator are not
 * school reads. They must opt in explicitly, never via an absent school. */
export const institutionCalendar = Symbol('institution calendar');
export async function findSemester(
  tx: Pick<Prisma.TransactionClient, 'tertiary_semester_links' | 'semesters'>,
  tenant_id: string,
  school: string | typeof institutionCalendar,
  term:
    | { id: string }
    | { academic_year_id: string; semester_number: number }
    | { academic_year_id: string; is_current: true }
    | { academic_year_id: string },
) {
  if (!tenant_id || !school) return null;
  let where: Prisma.semestersWhereInput = { ...term, tenant_id };
  const current = 'is_current' in term;
  if (current && school !== institutionCalendar) {
    const links = await tx.tertiary_semester_links.findMany({
      where: { tenant_id, organization_id: school },
      select: { semester_id: true },
      take: 1001,
    });
    if (links.length > 1000) throw new Error('School calendar limit exceeded');
    if (!links.length) return null;
    where = { ...where, id: { in: links.map((link) => link.semester_id) } };
  }
  const semester = await tx.semesters.findFirst({
    where,
    orderBy: { semester_number: 'desc' },
    select: {
      id: true,
      academic_year_id: true,
      semester_name: true,
      semester_number: true,
      registration_start: true,
      add_drop_deadline: true,
    },
  });
  if (!semester || school === institutionCalendar || current) return semester;
  return (await schoolSemester(tx, tenant_id, school, semester.id))
    ? semester
    : null;
}
