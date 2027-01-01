import type { restricted_funds } from '@prisma/client';
import type {
  RestrictedFundView,
  RestrictedFundReadQueryDto,
} from './dto/restricted-fund.dto';
import { allocationHistory } from './restricted-fund-allocation.helper';
import {
  type AlumniOecActor,
  notFound,
} from '../alumni/alumni-onboarding-events-contribution.helper';
import type { PrismaService } from '../prisma/prisma.service';

/** What a reader of a restricted fund sees; the lifecycle service answers it. */
export const fundView = (row: restricted_funds): RestrictedFundView => ({
  id: row.id,
  name: row.name ?? row.purpose_ref,
  purpose_ref: row.purpose_ref,
  currency: row.currency,
  status: row.status,
  version: row.version,
  created_by: row.created_by,
  approved_by: row.approved_by,
  approved_at: row.approved_at?.toISOString() ?? null,
  closed_at: row.closed_at?.toISOString() ?? null,
});

export async function fundDetail(
  prisma: PrismaService,
  actor: AlumniOecActor,
  id: string,
  query?: RestrictedFundReadQueryDto,
) {
  const row = await prisma.restricted_funds.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
      id,
    },
  });
  if (!row) throw notFound();
  // INV-VERIFY-202: the history this read can carry is a live keyset.
  const view = { pagination: 'LIVE_KEYSET' as const, ...fundView(row) };
  if (!query?.history) return view;
  return {
    ...view,
    allocations: await allocationHistory(prisma, actor, id, query),
  };
}
