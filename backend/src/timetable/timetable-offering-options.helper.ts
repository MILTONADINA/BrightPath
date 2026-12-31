import { PrismaService } from '../prisma/prisma.service';
import { TIMETABLE_OFFERING_OPTIONS_MAX } from './dto/timetable-offering-options.dto';

/**
 * Active offerings mapped in force to one class section of one school (FR-022.2).
 * Every read names tenant and school.
 */
export async function mappedOfferingChoices(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  classSectionId: string,
) {
  const school = { tenant_id: tenantId, organization_id: organizationId };
  const mappings = await prisma.tertiary_offering_section_mappings.findMany({
    where: { ...school, class_section_id: classSectionId, ended_at: null },
    select: { offering_id: true },
    orderBy: { id: 'asc' },
    take: TIMETABLE_OFFERING_OPTIONS_MAX,
  });
  if (mappings.length === 0) return { items: [] };
  const offerings = await prisma.course_offerings.findMany({
    where: {
      ...school,
      is_active: true,
      id: { in: mappings.map((row) => row.offering_id) },
    },
    select: {
      id: true,
      semester: true,
      courses: { select: { course_code: true, course_name: true } },
      academic_years: { select: { name: true } },
    },
    orderBy: { id: 'asc' },
    take: TIMETABLE_OFFERING_OPTIONS_MAX,
  });
  return {
    items: offerings.map((row) => ({
      id: row.id,
      label: `${row.courses.course_code} ${row.courses.course_name}, ${row.academic_years.name}, semester ${row.semester}`,
    })),
  };
}
