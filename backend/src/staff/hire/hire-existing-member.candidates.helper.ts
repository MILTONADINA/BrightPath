import { canonicalPersonId } from '../../auth/canonical-ids.helper';
import { SCHOOL_ROLES } from '../../auth/role-grants/first-school-role.catalogue';
import { isStaffMemberOfSchool } from '../../auth/role-grants/school-capability-holding.helper';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { PrismaService } from '../../prisma/prisma.service';
import type { HiringScope } from './hire-existing-member.authority';

const BATCH = 100;
/** A school with more grant holders than this is not answered silently short. */
const MAX_BATCHES = 50;

/** Live staff members of the school without a staff row there, by id. */
export async function unrecordedMemberIds(
  prisma: PrismaService,
  { tenantId, organizationId, actorId }: HiringScope,
  after: string | undefined,
  wanted: number,
): Promise<string[]> {
  const found: string[] = [];
  const now = new Date();
  let cursor = after && canonicalPersonId(after);
  for (let batch = 0; batch < MAX_BATCHES; batch++) {
    const rows = await prisma.access_grants.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        scope_kind: 'SCHOOL',
        status: 'ACTIVE',
        role: { in: [...SCHOOL_ROLES] },
        effective_from: { lte: now },
        OR: [{ effective_to: null }, { effective_to: { gt: now } }],
        ...(cursor ? { principal_id: { gt: cursor } } : {}),
      },
      select: { principal_id: true },
      distinct: ['principal_id'],
      orderBy: { principal_id: 'asc' },
      take: BATCH,
    });
    const ids = rows.map((row) => row.principal_id);
    const staffed = await prisma.staff.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        user_id: { in: ids },
      },
      select: { user_id: true },
      take: BATCH,
    });
    const recorded = new Set(staffed.map((row) => row.user_id));
    for (const id of ids) {
      // D17-HIRE-005: the caller cannot record themselves.
      if (recorded.has(id) || id === actorId) continue;
      const member = await isStaffMemberOfSchool(
        tenantId,
        organizationId,
        id,
        now,
        prisma,
      );
      if (member) found.push(id);
      if (found.length === wanted) return found;
    }
    if (rows.length < BATCH) return found;
    cursor = ids[ids.length - 1];
  }
  throw new DomainException(
    ErrorCode.OPERATION_NOT_PERMITTED,
    'The member list exceeds its bound',
  );
}
