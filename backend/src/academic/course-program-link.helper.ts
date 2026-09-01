import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * INV-CONC-004 — a write must delete only the child rows its request addresses.
 *
 * PATCH /academic/courses/:id carries at most ONE `program_id`, because the
 * portal's course form has a single "Program" select prefilled from
 * `programs[0]` (courses.service.ts flattens the link list to its first
 * element). The handler nevertheless ran
 *
 *     deleteMany({ where: { course_id: id } })      // keyed on the PARENT only
 *     create({ data: { …, year_level: 1, semester: 1 } })   // literal defaults
 *
 * so renaming a course erased its link to EVERY other programme and reset the
 * surviving link's authored placement (year_level / semester / is_core) to
 * defaults nobody chose. `program_courses` is not a bookkeeping join table:
 * academic-delete-guard.ts refuses DELETE /academic/courses/:id with 409
 * whenever such a row exists precisely because that curriculum map is "not
 * recoverable from either side once erased", and the rows are read as real
 * curriculum state by graduation-requirement and timetable-init queries.
 *
 * The relation is NOT one-to-one either: schema.prisma declares
 * `@@unique([program_id, course_id])` (the live index is
 * `program_courses_program_id_course_id_key`) and only a non-unique index on
 * `course_id`. The old comment's "assuming 1-to-1 enforcement" asserted an
 * invariant no database index enforces.
 *
 * So the request addresses exactly one (programme, course) link:
 *   • that link is ensured to exist, and
 *   • every other programme's link, and any existing link's authored
 *     attributes, are left untouched.
 * Removing a link is a separate, explicit act — this payload cannot express it.
 *
 * Lives outside CoursesService so the service stays under the 200-line limit.
 */
export async function updateCourseWithProgramLink(
  prisma: PrismaService,
  params: {
    courseId: string;
    programId: string;
    tenantId: string;
    courseData: Prisma.coursesUncheckedUpdateInput;
  },
) {
  const { courseId, programId, tenantId, courseData } = params;
  return prisma.$transaction(async (tx) => {
    // skipDuplicates leans on the (program_id, course_id) unique index: when
    // the link already exists this is a no-op, so its authored year_level /
    // semester / is_core survive the edit instead of being overwritten with
    // literal defaults. A brand-new link has no authored placement to preserve
    // and starts at the same seed a newly created course uses.
    await tx.program_courses.createMany({
      data: [
        {
          course_id: courseId,
          program_id: programId,
          year_level: 1,
          semester: 1,
          tenant_id: tenantId,
        },
      ],
      skipDuplicates: true,
    });

    return tx.courses.update({
      where: { id: courseId, tenant_id: tenantId },
      data: courseData,
    });
  });
}
