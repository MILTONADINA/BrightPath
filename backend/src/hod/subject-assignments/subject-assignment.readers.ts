import {
  inForceRecords,
  payloadOf,
  textOf,
} from '../../departments/school-records/school-record-in-force.helper';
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
 * The governed subject assignments in force now (SR-004), for active staff. A
 * tuple that already has a `staff_subject_assignments` row is left to that row
 * (SR-005).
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
    .map((row) => {
      const payload = payloadOf(row.payload);
      return {
        id: row.id,
        record_key: row.record_key,
        staff_id: textOf(payload.staff_id),
        subject_id: textOf(payload.subject_id),
      };
    })
    .filter((a) => !staffIds || staffIds.includes(a.staff_id));
  if (held.length === 0) return [];

  const ids = [...new Set(held.map((a) => a.staff_id))];
  const [staff, legacy] = await Promise.all([
    prisma.staff.findMany({
      where: { tenant_id: tenantId, id: { in: ids }, deleted_at: null },
      select: { id: true },
    }),
    prisma.staff_subject_assignments.findMany({
      where: { tenant_id: tenantId, staff_id: { in: ids } },
      select: {
        staff_id: true,
        subject_id: true,
        class_id: true,
        academic_year_id: true,
      },
    }),
  ]);
  const active = new Set(staff.map((s) => s.id));
  const existing = new Set(legacy.map(assignmentKey));
  return held.filter(
    (a) => active.has(a.staff_id) && !existing.has(a.record_key),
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
  });
  const inDepartment = new Set(subjects.map((s) => s.id));
  return [
    ...new Set(
      held.filter((a) => inDepartment.has(a.subject_id)).map((a) => a.staff_id),
    ),
  ];
}
