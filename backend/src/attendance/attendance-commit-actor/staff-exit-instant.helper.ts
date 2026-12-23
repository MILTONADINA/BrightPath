import { PrismaService } from '../../prisma/prisma.service';

const EXIT_PAGE = 100;

/**
 * When the person's latest staff exit in this tenant was carried out, or null
 * when none was. A scheduled or cancelled exit removes nothing. An exit can be
 * fenced after it was due, so its instant is the later of its effective_at and
 * the fence's write to the employment it ended (hr_employments.updated_at).
 * The exit record does not say whether it reached one school or the whole
 * tenant, so no school is predicated here. staff.user_id is unique: a person
 * has one staff record. Every read carries the tenant predicate (service_role
 * bypasses RLS).
 */
export async function latestStaffExitAt(
  prisma: PrismaService,
  tenantId: string,
  personId: string,
): Promise<Date | null> {
  const staff = await prisma.staff.findFirst({
    where: { tenant_id: tenantId, user_id: personId },
    select: { id: true },
  });
  if (!staff) return null;
  const employments = await prisma.hr_employments.findMany({
    where: { tenant_id: tenantId, staff_id: staff.id },
    select: { id: true, updated_at: true },
    orderBy: [{ effective_from: 'desc' }, { id: 'desc' }],
    take: EXIT_PAGE,
  });
  const exits = await prisma.hr_exit_transitions.findMany({
    where: {
      tenant_id: tenantId,
      state: 'effected',
      employment_id: { in: employments.map((e) => e.id) },
    },
    select: { employment_id: true, effective_at: true },
    orderBy: [{ effective_at: 'desc' }, { id: 'desc' }],
    take: EXIT_PAGE,
  });
  const writtenAt = new Map(employments.map((e) => [e.id, e.updated_at]));
  let latest: Date | null = null;
  for (const exit of exits) {
    for (const at of [exit.effective_at, writtenAt.get(exit.employment_id)]) {
      if (at && (!latest || at > latest)) latest = at;
    }
  }
  return latest;
}
