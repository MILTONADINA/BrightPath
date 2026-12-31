import type { PrismaService } from '../../prisma/prisma.service';
import { EVERY_ROW_PAGE, everyRow } from './every-row.helper';
import { inForceRecords } from './school-record-in-force.helper';

export interface GovernedMembershipQuery {
  tenantId: string;
  schoolIds?: readonly string[];
  departmentId?: string;
  staffId?: string;
}

/**
 * The governed department memberships in force now (SR-004), for active staff
 * of the record's own school. A pair that already has a `staff_departments` row is left to that row
 * (SR-005): the caller has read it as it always did.
 */
export async function governedMemberships(
  prisma: Pick<
    PrismaService,
    'school_record_versions' | 'staff' | 'staff_departments'
  >,
  query: GovernedMembershipQuery,
) {
  const records = await inForceRecords(prisma, {
    tenantId: query.tenantId,
    family: 'staff_department',
    schoolIds: query.schoolIds,
    ...(query.departmentId && {
      // Keys are stored lower-case; a route id may arrive in any case.
      recordKey: { endsWith: `:${query.departmentId.toLowerCase()}` },
    }),
  });
  const held = records
    .filter((row) => !row.ends)
    // The table CHECK makes both ids present for this family.
    .map((row) => ({
      id: row.id,
      organization_id: row.organization_id,
      staff_id: row.staff_id as string,
      department_id: row.department_id as string,
      is_primary: row.is_primary === true,
      role_in_dept: row.role_in_dept,
      joined_at: row.effective_from,
    }))
    .filter(
      (m) => !query.staffId || m.staff_id === query.staffId.toLowerCase(),
    );
  if (held.length === 0) return [];

  const staffIds = [...new Set(held.map((m) => m.staff_id))];
  const [staff, legacy] = await Promise.all([
    prisma.staff.findMany({
      where: {
        tenant_id: query.tenantId,
        id: { in: staffIds },
        deleted_at: null,
      },
      select: {
        id: true,
        organization_id: true,
        staff_number: true,
        designation: true,
        department: true,
        profiles: { select: { full_name: true } },
      },
      take: staffIds.length,
    }),
    everyRow('Department memberships of governed staff', (after) =>
      prisma.staff_departments.findMany({
        where: {
          id: after,
          tenant_id: query.tenantId,
          staff_id: { in: staffIds },
        },
        select: { id: true, staff_id: true, department_id: true },
        orderBy: { id: 'asc' },
        take: EVERY_ROW_PAGE,
      }),
    ),
  ]);
  const active = new Map(staff.map((s) => [s.id, s]));
  const existing = new Set(
    legacy.map((row) => `${row.staff_id}:${row.department_id}`),
  );
  return held.flatMap(({ organization_id, ...membership }) => {
    const person = active.get(membership.staff_id);
    const key = `${membership.staff_id}:${membership.department_id}`;
    return person?.organization_id === organization_id && !existing.has(key)
      ? [{ ...membership, staff: person }]
      : [];
  });
}
