import { PrismaService } from '../prisma/prisma.service';
import { readCompleteSet } from '../common/complete-read.helper';

const ELIGIBLE_HOD_PAGE_SIZE = 100;
const ELIGIBLE_HOD_CEILING = 5_000;

/** Read the eligible-HOD set completely; never present page one as the set. */
export function loadAllEligibleHodStaff(
  prisma: PrismaService,
  tenantId: string,
  schoolId?: string,
) {
  return readCompleteSet(
    'eligible HOD staff',
    (take, cursorId) =>
      prisma.staff.findMany({
        where: {
          tenant_id: tenantId,
          deleted_at: null,
          employment_status: 'active',
          ...(schoolId ? { organization_id: schoolId } : {}),
        },
        include: {
          profiles: { select: { id: true, full_name: true, email: true } },
        },
        orderBy: { id: 'asc' },
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    { pageSize: ELIGIBLE_HOD_PAGE_SIZE, ceiling: ELIGIBLE_HOD_CEILING },
  );
}
