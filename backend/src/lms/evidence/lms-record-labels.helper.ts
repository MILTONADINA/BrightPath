import type { EvidenceTx } from './lms-evidence-contract';
import type { RecordContent, RecordScope } from './lms-record.family';

const ids = (values: (string | null)[]) => [
  ...new Set(values.filter((value): value is string => value !== null)),
];

/** Names for one page of rows (at most 100), read at the acting school. */
export async function completionLabels(
  tx: EvidenceTx,
  scope: RecordScope,
  rows: readonly RecordContent[],
): Promise<string[]> {
  const tenant_id = scope.tenantId;
  const courses = await tx.courses.findMany({
    where: { tenant_id, id: { in: ids(rows.map((r) => r.course_id)) } },
    select: { id: true, course_name: true },
    take: 100,
  });
  const units = await tx.course_units.findMany({
    where: { tenant_id, id: { in: ids(rows.map((r) => r.module_id)) } },
    select: { id: true, unit_name: true },
    take: 100,
  });
  const students = await tx.students.findMany({
    where: {
      tenant_id,
      organization_id: scope.schoolId,
      profile_id: { in: ids(rows.map((r) => r.learner_id)) },
    },
    select: { profile_id: true, first_name: true, last_name: true },
    take: 100,
  });
  return rows.map((row) => {
    const learner = students.find((s) => s.profile_id === row.learner_id);
    return [
      learner ? `${learner.first_name} ${learner.last_name}` : 'Learner',
      courses.find((c) => c.id === row.course_id)?.course_name ?? 'Course',
      units.find((u) => u.id === row.module_id)?.unit_name ?? 'Module',
    ].join(' · ');
  });
}

export async function mediaLabels(
  tx: EvidenceTx,
  scope: RecordScope,
  rows: readonly RecordContent[],
): Promise<string[]> {
  const materials = await tx.course_materials.findMany({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.schoolId,
      id: { in: ids(rows.map((r) => r.material_id)) },
    },
    select: { id: true, title: true },
    take: 100,
  });
  return rows.map(
    (row) =>
      `${materials.find((m) => m.id === row.material_id)?.title ?? 'Material'} · ${row.codec}/${row.container}`,
  );
}
