import type { PrismaService } from '../../prisma/prisma.service';
import {
  inForceRecords,
  payloadOf,
  textOf,
} from './school-record-in-force.helper';

export interface GovernedMembershipQuery {
  tenantId: string;
  schoolIds?: readonly string[];
  departmentId?: string;
  staffId?: string;
}

/**
 * The governed department memberships in force now (SR-004), for active staff.
 * A pair that already has a `staff_departments` row is left to that row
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
      recordKey: { endsWith: `:${query.departmentId}` },
    }),
  });
  const held = records
    .filter((row) => !row.ends)
    .map((row) => {
      const payload = payloadOf(row.payload);
      return {
        id: row.id,
        organization_id: row.organization_id,
        staff_id: textOf(payload.staff_id),
        department_id: textOf(payload.department_id),
        is_primary: payload.is_primary === true,
        role_in_dept:
          typeof payload.role_in_dept === 'string'
            ? payload.role_in_dept
            : null,
        joined_at: row.effective_from,
      };
    })
    .filter((m) => !query.staffId || m.staff_id === query.staffId);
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
        staff_number: true,
        designation: true,
        department: true,
        profiles: { select: { full_name: true } },
      },
    }),
    prisma.staff_departments.findMany({
      where: { tenant_id: query.tenantId, staff_id: { in: staffIds } },
      select: { staff_id: true, department_id: true },
    }),
  ]);
  const active = new Map(staff.map((s) => [s.id, s]));
  const existing = new Set(
    legacy.map((row) => `${row.staff_id}:${row.department_id}`),
  );
  return held.flatMap((membership) => {
    const person = active.get(membership.staff_id);
    const key = `${membership.staff_id}:${membership.department_id}`;
    return person && !existing.has(key)
      ? [{ ...membership, staff: person }]
      : [];
  });
}
