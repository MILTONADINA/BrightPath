import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ADVISORY_JOB_MAX_PASSES_PER_SCOPE,
  ADVISORY_JOB_SCOPE_PAGE,
  type AdvisoryJobScope,
} from './asj-advisories.job';
import { AssetJourneyAdvisoriesService } from './asj-advisories.service';

/** One leaf, bounded passes, each with explicit tenant and school ids. */
export async function evaluateAdvisoryScope(
  advisories: AssetJourneyAdvisoriesService,
  scope: AdvisoryJobScope,
): Promise<number> {
  let cursor: string | null = null;
  let created = 0;
  for (let pass = 0; pass < ADVISORY_JOB_MAX_PASSES_PER_SCOPE; pass += 1) {
    const out = await advisories.evaluateThresholds(
      scope.tenant_id,
      scope.organization_id,
      cursor,
    );
    created += out.created;
    if (!out.nextCursor) break;
    cursor = out.nextCursor;
  }
  return created;
}

/** Keyset page of (tenant_id, organization_id) leaves owning active store items. */
export function advisoryScopePage(
  prisma: PrismaService,
  after: AdvisoryJobScope | null,
): Promise<AdvisoryJobScope[]> {
  const afterTenant = after?.tenant_id ?? null;
  const afterOrg = after?.organization_id ?? null;
  return prisma.$queryRaw<AdvisoryJobScope[]>(Prisma.sql`
      SELECT DISTINCT s.tenant_id, s.organization_id
      FROM public.store_items s
      JOIN public.organizations o
        ON o.id = s.organization_id AND o.tenant_id = s.tenant_id
      WHERE s.is_active = true
        AND s.organization_id IS NOT NULL
        AND s.min_stock_level IS NOT NULL
        AND (${afterTenant}::uuid IS NULL
             OR (s.tenant_id, s.organization_id) > (${afterTenant}::uuid, ${afterOrg}::uuid))
      ORDER BY s.tenant_id ASC, s.organization_id ASC
      LIMIT ${ADVISORY_JOB_SCOPE_PAGE}
    `);
}
