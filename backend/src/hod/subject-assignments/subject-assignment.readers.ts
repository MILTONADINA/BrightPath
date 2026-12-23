import {
  EVERY_ROW_PAGE,
  everyRow,
} from '../../departments/school-records/every-row.helper';
import { inForceRecords } from '../../departments/school-records/school-record-in-force.helper';
import type { PrismaService } from '../../prisma/prisma.service';

type ReadClient = Pick<
  PrismaService,
  'school_record_versions' | 'staff' | 'staff_subject_assignments' | 'subjects'
>;

/** One key per (staff, subject, class, year), the legacy unique tuple. */
export const assignmentKey = (row: {
  staff_id: string;
  subject_id: string;
  class_id?: string | null;
  academic_year_id?: string | null;
}) =>
  [
    row.staff_id,
    row.subject_id,
    row.class_id ?? '-',
    row.academic_year_id ?? '-',
  ].join(':');

/**
 * The governed subject assignments in force now (SR-004), for active staff of
 * the record's own school. A tuple that already has a
 * `staff_subject_assignments` row is left to that row (SR-005).
 */
export async function governedAssignments(
  prisma: ReadClient,
  tenantId: string,
  staffIds?: readonly string[],
) {
  const records = await inForceRecords(prisma, {
    tenantId,
    family: 'staff_subject_assignment',
  });
  const held = records
    .filter((row) => !row.ends)
    // The table CHECK makes both ids present for this family.
    .map((row) => ({
      id: row.id,
      organization_id: row.organization_id,
      record_key: row.record_key,
      staff_id: row.staff_id as string,
      subject_id: row.subject_id as string,
    }))
    .filter((a) => !staffIds || staffIds.includes(a.staff_id));
  if (held.length === 0) return [];

  const ids = [...new Set(held.map((a) => a.staff_id))];
  const [staff, legacy] = await Promise.all([
    prisma.staff.findMany({
      where: { tenant_id: tenantId, id: { in: ids }, deleted_at: null },
      select: { id: true, organization_id: true },
      take: ids.length,
    }),
    everyRow('Subject assignments of governed staff', (after) =>
      prisma.staff_subject_assignments.findMany({
        where: { id: after, tenant_id: tenantId, staff_id: { in: ids } },
        select: {
          id: true,
          staff_id: true,
          subject_id: true,
          class_id: true,
          academic_year_id: true,
        },
        orderBy: { id: 'asc' },
        take: EVERY_ROW_PAGE,
      }),
    ),
  ]);
  const schoolOf = new Map(staff.map((s) => [s.id, s.organization_id]));
  const existing = new Set(legacy.map(assignmentKey));
  return held.filter(
    (a) =>
      schoolOf.get(a.staff_id) === a.organization_id &&
      !existing.has(a.record_key),
  );
}

/** Staff teaching a subject of this department through a governed record. */
export async function governedSubjectStaffIds(
  prisma: ReadClient,
  tenantId: string,
  departmentId: string,
): Promise<string[]> {
  const held = await governedAssignments(prisma, tenantId);
  if (held.length === 0) return [];
  const subjects = await prisma.subjects.findMany({
    where: {
      tenant_id: tenantId,
      department_id: departmentId,
      id: { in: held.map((a) => a.subject_id) },
    },
    select: { id: true },
    take: held.length,
  });
  const inDepartment = new Set(subjects.map((s) => s.id));
  return [
    ...new Set(
      held.filter((a) => inDepartment.has(a.subject_id)).map((a) => a.staff_id),
    ),
  ];
}
