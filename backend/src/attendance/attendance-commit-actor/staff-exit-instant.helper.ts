import { PrismaService } from '../../prisma/prisma.service';

const EMPLOYMENT_PAGE = 100;

/**
 * When the person's latest staff exit in this tenant took effect, or null when
 * none did. A scheduled or cancelled exit removes nothing. The exit record does
 * not say whether it reached one school or the whole tenant, so no school is
 * predicated here. staff.user_id is unique: a person has one staff record.
 * Every read carries the tenant predicate (service_role bypasses RLS).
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
    select: { id: true },
    orderBy: [{ effective_from: 'desc' }, { id: 'desc' }],
    take: EMPLOYMENT_PAGE,
  });
  const exit = await prisma.hr_exit_transitions.findFirst({
    where: {
      tenant_id: tenantId,
      state: 'effected',
      employment_id: { in: employments.map((e) => e.id) },
    },
    select: { effective_at: true },
    orderBy: { effective_at: 'desc' },
  });
  return exit?.effective_at ?? null;
}
