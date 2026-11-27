import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { healthStudentWhere } from '../health/health-organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';

/** Numerator and denominator span the same authorized live-student set. */
export async function calculateImmunizationCoverage(
  prisma: PrismaService,
  tenantId: string,
  vaccineNames: string[] | undefined,
  scope: ActorOrganizationScope | undefined,
) {
  const liveStudents = await prisma.students.findMany({
    // prisma-scan-allow-unbounded: an exact coverage denominator needs every
    // id in the actor-authorized student population.
    where: healthStudentWhere(tenantId, scope),
    select: { id: true },
  });
  const liveIds = new Set(liveStudents.map((student) => student.id));
  const requested = [
    ...new Set((vaccineNames ?? []).map((name) => name.trim()).filter(Boolean)),
  ];
  const where: Prisma.immunization_recordsWhereInput = {
    tenant_id: tenantId,
    student_id: { in: [...liveIds] },
    ...(requested.length ? { vaccine_name: { in: requested } } : {}),
  };
  const rows = await prisma.immunization_records.findMany({
    // prisma-scan-allow-unbounded: exact distinct-student numerator.
    where,
    select: { vaccine_name: true, student_id: true },
  });
  const byVaccine = new Map<string, Set<string>>(
    requested.map((name) => [name, new Set<string>()]),
  );
  for (const row of rows) {
    if (!liveIds.has(row.student_id)) continue;
    const students = byVaccine.get(row.vaccine_name) ?? new Set<string>();
    students.add(row.student_id);
    byVaccine.set(row.vaccine_name, students);
  }
  const result: Record<
    string,
    { total: number; vaccinated: number; rate: number }
  > = {};
  for (const [vaccine, students] of byVaccine) {
    const total = liveIds.size;
    const vaccinated = students.size;
    result[vaccine] = {
      total,
      vaccinated,
      rate: total ? Math.round((vaccinated / total) * 100) : 0,
    };
  }
  return result;
}
