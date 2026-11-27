import type { PrismaService } from '../prisma/prisma.service';
import type { CohortAssignment } from './profile-selector.helper';
import {
  LIVE_ACTIVATION_CEILING,
  assertWithinLiveActivationCeiling,
} from './release-authority-snapshot-bound.helper';

/**
 * Review F8/F9 (cohort read): assignment rows are append-only and versioned by
 * generation; resolveCohort uses only the newest generation of the actor's
 * exact school scope and of the tenant-wide scope. Reading exactly those rows
 * replaces an arbitrary take-N over all of a tenant's history, which could
 * drop another scope's current assignment from the decision.
 */
export async function readCohortAssignments(
  prisma: PrismaService,
  targetKey: string,
  tenantId: string,
  schoolId: string | null,
): Promise<CohortAssignment[]> {
  // Only the actor's exact school scope and the tenant-wide scope can resolve
  // its cohort, and only each scope's newest generation is current, so read
  // exactly those rows. A scope whose newest generation holds more rows than
  // the ceiling is refused (fail closed), never truncated.
  const scopes: (string | null)[] =
    schoolId === null ? [null] : [schoolId, null];
  const out: CohortAssignment[] = [];
  for (const school_id of scopes) {
    const where = { target_key: targetKey, tenant_id: tenantId, school_id };
    const top = await prisma.release_authority_cohort_assignments.findFirst({
      where,
      orderBy: { generation: 'desc' },
      select: { generation: true },
    });
    if (!top) continue;
    const rows = await prisma.release_authority_cohort_assignments.findMany({
      where: { ...where, generation: top.generation },
      orderBy: { id: 'asc' },
      take: LIVE_ACTIVATION_CEILING + 1,
    });
    assertWithinLiveActivationCeiling(rows.length);
    out.push(...rows.map((r) => ({ ...r, generation: Number(r.generation) })));
  }
  return out;
}
