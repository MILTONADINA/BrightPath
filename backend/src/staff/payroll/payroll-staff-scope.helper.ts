import { NotFoundException } from '@nestjs/common';
import type { PayrollDb, PayrollRowScope } from './payroll-run-hydrate.helper';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function memberNotFound(): NotFoundException {
  return new NotFoundException({ code: 'NOT_FOUND' });
}

/** Refuse a malformed id before it can reach PostgreSQL's UUID cast. */
function assertStaffId(id: string): void {
  if (!UUID.test(id)) throw memberNotFound();
}

/**
 * D29-NOPAYEE-002: the staff id is the only identity a bank file carries, so it
 * must name a current staff record of this tenant and employer school. The
 * caller's spelling is replaced by the database's own before anything is
 * hashed, compared or stored.
 */
export async function resolvePayrollStaff(
  db: PayrollDb,
  scope: PayrollRowScope,
  employeeId: string,
): Promise<{ id: string; userId: string | null }> {
  assertStaffId(employeeId);
  const staff = await db.staff.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      id: employeeId.toLowerCase(),
      deleted_at: null,
    },
    select: { id: true, user_id: true },
  });
  if (!staff) throw memberNotFound();
  return { id: staff.id, userId: staff.user_id ?? null };
}

/**
 * The cohort with every id in canonical spelling and the account of each stored
 * staff record (D29-SELF-ID). A member already frozen in the predecessor version
 * keeps its frozen account without a new read (D29-NOPAYEE-003).
 */
export async function resolvePayrollMembers<T extends { employeeId: string }>(
  db: PayrollDb,
  scope: PayrollRowScope,
  members: readonly T[],
  frozen: ReadonlyMap<string, string | null> = new Map(),
): Promise<(T & { userId: string | null })[]> {
  // The whole cohort is well formed before the first lookup starts.
  for (const member of members) assertStaffId(member.employeeId);
  return Promise.all(
    members.map(async (member) => {
      const spelled = member.employeeId.toLowerCase();
      const kept = frozen.get(spelled);
      if (kept !== undefined)
        return { ...member, employeeId: spelled, userId: kept };
      const staff = await resolvePayrollStaff(db, scope, member.employeeId);
      return { ...member, employeeId: staff.id, userId: staff.userId };
    }),
  );
}
