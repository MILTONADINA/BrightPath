import type { PrismaService } from '../../prisma/prisma.service';
import type { TvetCompetencySchool } from './tvet-competency-scope';

/** The stored request without its reason: what every list and summary reads. */
export const ACCOMMODATION_REQUEST_SELECT = {
  id: true,
  student_id: true,
  unit_version_id: true,
  accommodation_key: true,
  requested_by: true,
  created_at: true,
} as const;

interface RequestRow {
  id: string;
  student_id: string;
  unit_version_id: string;
  accommodation_key: string;
  requested_by: string;
  created_at: Date;
}

/** Names, unit keys and approval state for one bounded page of requests. */
export async function describeAccommodationRequests(
  prisma: PrismaService,
  school: TvetCompetencySchool,
  userId: string,
  rows: RequestRow[],
) {
  const scope = {
    tenant_id: school.tenantId,
    organization_id: school.organizationId,
  };
  const [students, units, approvals] = await Promise.all([
    prisma.students.findMany({
      where: { ...scope, id: { in: rows.map((r) => r.student_id) } },
      select: { id: true, first_name: true, last_name: true },
      take: rows.length,
    }),
    prisma.competency_unit_versions.findMany({
      where: { ...scope, id: { in: rows.map((r) => r.unit_version_id) } },
      select: { id: true, unit_key: true },
      take: rows.length,
    }),
    prisma.competency_accommodations.findMany({
      where: { ...scope, request_id: { in: rows.map((r) => r.id) } },
      select: { request_id: true },
      take: rows.length,
    }),
  ]);
  const names = new Map(
    students.map((s) => [s.id, `${s.first_name} ${s.last_name}`]),
  );
  const keys = new Map(units.map((u) => [u.id, u.unit_key]));
  const approved = new Set(approvals.map((a) => a.request_id));
  return (row: RequestRow) => ({
    id: row.id,
    student_id: row.student_id,
    student_name: names.get(row.student_id) ?? 'Name unavailable',
    unit_version_id: row.unit_version_id,
    unit_key: keys.get(row.unit_version_id) ?? 'Unit unavailable',
    accommodation_key: row.accommodation_key,
    approved: approved.has(row.id),
    entered_by_you: row.requested_by === userId,
    created_at: row.created_at,
  });
}
