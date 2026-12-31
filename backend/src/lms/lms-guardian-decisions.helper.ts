import type { PrismaService } from '../prisma/prisma.service';
import {
  activeDecision,
  receiptTarget,
} from './access-grants/decision-receipt';
import { guardianChain } from './access-grants/guardian-context';

interface StoredGrant {
  id: string;
  organization_id: string;
  material_id: string;
  student_id: string;
  guardian_user_id: string;
  purpose: string;
  projection: string;
}

const chainOf = (grant: StoredGrant): string =>
  guardianChain({
    materialId: grant.material_id,
    studentId: grant.student_id,
    guardianUserId: grant.guardian_user_id,
    purpose: grant.purpose,
  });

/**
 * Feature-66 FR-009.d: the grant rows that still open a read. Decisions are
 * appended and grant rows never rewritten, so the latest decision of a chain
 * says whether its row is in force and with which projection. A row with no
 * chain is returned unchanged.
 */
export async function latestDecisionsOnGrants<T extends StoredGrant>(
  prisma: PrismaService,
  tenantId: string,
  grants: T[],
  limit: number,
): Promise<T[]> {
  if (grants.length === 0) return grants;
  // One row per chain, and no more chains than grant rows.
  const latest = await prisma.lms_guardian_grant_decisions.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: { in: grants.map((grant) => grant.organization_id) },
      chain_id: { in: grants.map(chainOf) },
    },
    orderBy: { version_no: 'desc' },
    distinct: ['organization_id', 'chain_id'],
    take: limit,
  });
  const byChain = new Map(
    latest.map((row) => [`${row.organization_id} ${row.chain_id}`, row]),
  );
  const now = new Date();
  return grants.flatMap((grant) => {
    const decision = byChain.get(`${grant.organization_id} ${chainOf(grant)}`);
    if (!decision) return [grant];
    if (decision.record_ref !== grant.id || !activeDecision(decision, now))
      return [];
    const target = receiptTarget(decision.request) as { projection?: unknown };
    const projection = target.projection === 'content' ? 'content' : 'summary';
    return [{ ...grant, projection }];
  });
}
