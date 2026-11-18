import { DomainException, ErrorCode } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';
import { AssetStockModelPageQueryDto } from './dto/asset-stock-model.dto';
import type { AssetMaintenanceFindingsDetailDto } from './dto/asset-maintenance.dto';
import {
  type AssetLeafContext,
  decimalString,
  isoDate,
  keysetAfterTime,
  keysetPage,
  pageSize,
} from './asset-stock-model.helper';

type Db = Pick<
  PrismaService,
  'assets' | 'maintenance_requests' | 'maintenance_completions'
>;

/** Completions read per page are bounded; past it chains_complete is false. */
const COMPLETIONS_PER_WORK_ORDER = 20;

type CompletionRow = Awaited<
  ReturnType<PrismaService['maintenance_completions']['findMany']>
>[number];

function completionView(c: CompletionRow, supersededBy: Map<string, string>) {
  return {
    id: c.id,
    work_order_version: c.work_order_version,
    performer_ref: c.performer_ref,
    performed_at: c.performed_at.toISOString(),
    performed_local_date: isoDate(c.performed_local_date),
    performed_local_time: c.performed_local_time,
    performed_timezone: c.performed_timezone,
    findings: c.findings,
    // JSONB written only by findingsDetailJson (parts + meter_readings) and
    // CHECKed to be an object; Prisma types the column as plain JSON.
    findings_detail:
      (c.findings_detail as AssetMaintenanceFindingsDetailDto | null) ?? null,
    // FR-015: money with its currency; a missing figure stays null (unknown).
    cost: {
      amount: decimalString(c.cost_amount),
      currency: c.cost_currency ?? null,
    },
    finance_ref: c.finance_ref,
    inspection_ref: c.inspection_ref,
    next_due_rule: c.next_due_rule,
    accepted_by: c.accepted_by,
    accepted_at: c.accepted_at.toISOString(),
    supersedes_completion_id: c.supersedes_completion_id,
    superseded_by_completion_id: supersededBy.get(c.id) ?? null,
    created_at: c.created_at.toISOString(),
  };
}

/**
 * FR-006 / FR-014 (BP-BLUEPRINT-0752-001): work orders for one asset with their
 * completion chains (corrections included), keyset-paginated oldest first
 * (page <= 100). Every query predicates the tenant AND the caller's school
 * leaves AND the asset; an asset outside them answers ASSET.REGISTER.NOT_FOUND
 * with no existence leak.
 */
export async function readAssetMaintenance(
  db: Db,
  ctx: AssetLeafContext,
  assetId: string,
  query: AssetStockModelPageQueryDto,
) {
  const asset = await db.assets.findFirst({
    where: {
      id: assetId,
      tenant_id: ctx.tenantId,
      organization_id: { in: ctx.leafIds },
    },
    select: { id: true, organization_id: true },
  });
  if (!asset) {
    throw new DomainException(
      ErrorCode.ASSET_REGISTER_NOT_FOUND,
      'Asset not found.',
    );
  }
  const scope = {
    tenant_id: ctx.tenantId,
    organization_id: asset.organization_id,
  };
  const size = pageSize(query.limit);
  const rows = await db.maintenance_requests.findMany({
    where: {
      ...scope,
      asset_id: asset.id,
      ...keysetAfterTime('created_at', query.cursor),
    },
    orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
    take: size + 1,
  });
  const page = keysetPage(rows, size, (r) => r.created_at);
  const bound = page.items.length * COMPLETIONS_PER_WORK_ORDER;
  const completions =
    page.items.length === 0
      ? []
      : await db.maintenance_completions.findMany({
          where: {
            ...scope,
            maintenance_request_id: { in: page.items.map((r) => r.id) },
          },
          orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
          take: bound + 1,
        });
  const kept = completions.slice(0, bound);
  const supersededBy = new Map<string, string>();
  for (const c of kept) {
    if (c.supersedes_completion_id) {
      supersededBy.set(c.supersedes_completion_id, c.id);
    }
  }
  return {
    asset_id: asset.id,
    items: page.items.map((r) => ({
      id: r.id,
      title: r.title,
      status: r.status,
      priority: r.priority,
      work_order_version: r.work_order_version,
      created_at: r.created_at.toISOString(),
      completed_at: r.completed_at ? r.completed_at.toISOString() : null,
      completions: kept
        .filter((c) => c.maintenance_request_id === r.id)
        .map((c) => completionView(c, supersededBy)),
    })),
    next_cursor: page.next_cursor,
    chains_complete: completions.length <= bound,
  };
}
