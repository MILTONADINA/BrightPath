import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import type { PrismaService } from '../prisma/prisma.service';

/** Employment states in which a staff member can hold a class. */
const LIVE_EMPLOYMENT = ['active', 'probation', 'on_leave'];

/**
 * Feature 31 FR-041: the staff record by which [actorId] can be a class or
 * section teacher in one of [schoolIds]. It is theirs in this tenant and live
 * on the school date, by the definition the staff choices read uses: not
 * removed; active, on probation or on leave; not ended. Null otherwise.
 */
export async function liveClassTeacherStaff(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
  schoolIds: string[],
): Promise<{ id: string; organization_id: string } | null> {
  if (schoolIds.length === 0) return null;
  const today = await startOfTenantLocalDay(prisma, tenantId);
  return prisma.staff.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: { in: schoolIds },
      deleted_at: null,
      employment_status: { in: LIVE_EMPLOYMENT },
      AND: [
        { OR: [{ user_id: actorId }, { profile_id: actorId }] },
        {
          OR: [
            { termination_date: null },
            { termination_date: { gte: today } },
          ],
        },
        {
          OR: [
            { resignation_date: null },
            { resignation_date: { gte: today } },
          ],
        },
        {
          OR: [
            { contract_end_date: null },
            { contract_end_date: { gte: today } },
          ],
        },
      ],
    },
    select: { id: true, organization_id: true },
  });
}
