import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import {
  assertMaterializationWithinLimit,
  materializedPageWeight,
} from '../common/materialization-limit.helper';
import { PrismaService } from '../prisma/prisma.service';
import { HOD_ANALYTICS_CAP as CAP } from './hod-analytics.helper';
import { governedAssignments } from './subject-assignments/subject-assignment.readers';

interface StaffCourse {
  staff_id: string;
  subjects: { name: string };
}

/** feature-62 SR-004: the courses of the governed assignments in force. */
export async function governedStaffCourses(
  prisma: PrismaService,
  tenantId: string,
  staffIds: string[],
): Promise<StaffCourse[]> {
  const held = await governedAssignments(prisma, tenantId, staffIds);
  if (held.length === 0) return [];
  const subjectIds = [...new Set(held.map((a) => a.subject_id))];
  const subjects = await prisma.subjects.findMany({
    where: { tenant_id: tenantId, id: { in: subjectIds } },
    select: { id: true, name: true },
    // `id` is unique, so this bound can never cut a row (INV-TRUTH-004).
    take: subjectIds.length,
  });
  const names = new Map(subjects.map((s) => [s.id, s.name]));
  return held.flatMap((a) => {
    const name = names.get(a.subject_id);
    return name ? [{ staff_id: a.staff_id, subjects: { name } }] : [];
  });
}

/** Every course of the given staff: the existing rows, then governed ones. */
export async function completeStaffCourses(
  prisma: PrismaService,
  tenantId: string,
  staffIds: string[],
): Promise<StaffCourse[]> {
  if (staffIds.length === 0) return [];
  const assignments: StaffCourse[] = [];
  let materializedRows = 0;
  let cursor: CreatedAtCursor | null = null;
  for (;;) {
    // INV-TRUTH-004: the old nested take ran before course-name de-duplication,
    // so duplicate assignments consumed the cap and hid later subjects. Exhaust
    // stable pages for the final staff set before treating its Set as complete.
    const page = toCursorPage(
      await prisma.staff_subject_assignments.findMany({
        ...createdAtCursorArgs(cursor),
        where: { tenant_id: tenantId, staff_id: { in: staffIds } },
        select: {
          id: true,
          staff_id: true,
          created_at: true,
          subjects: { select: { name: true } },
        },
        orderBy: { id: 'asc' },
        take: CAP + 1,
      }),
      CAP,
      0,
    );
    const incomingRows = materializedPageWeight(page.data, () => 1);
    assertMaterializationWithinLimit(
      materializedRows,
      incomingRows,
      'HOD staff-subject assignments',
    );
    materializedRows += incomingRows;
    assignments.push(...page.data);
    if (!page.meta.nextCursor) break;
    cursor = decodeCreatedAtCursor(page.meta.nextCursor);
  }
  const governed = await governedStaffCourses(prisma, tenantId, staffIds);
  return assignments.concat(governed);
}
