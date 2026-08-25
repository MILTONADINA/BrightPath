import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export async function queryInstructorWorkload(
  prisma: PrismaService,
  tenantId: string,
): Promise<Record<string, { units: number; hours: number }>> {
  type Row = { instructor_id: string; units: number; hours: number };
  const rows = await prisma.$queryRaw<Row[]>(Prisma.sql`
    SELECT a.instructor_id::text AS instructor_id, COUNT(u.id)::int AS units,
           COALESCE(SUM(u.total_hours), 0)::int AS hours
    FROM tvet_unit_instructor_assignments a
    INNER JOIN competency_units u ON u.id = a.competency_unit_id AND u.tenant_id = a.tenant_id
    WHERE a.tenant_id = ${tenantId}::uuid AND a.is_active = true
    GROUP BY a.instructor_id`);
  return Object.fromEntries(
    rows.map((row) => [
      row.instructor_id,
      { units: Number(row.units) || 0, hours: Number(row.hours) || 0 },
    ]),
  );
}
