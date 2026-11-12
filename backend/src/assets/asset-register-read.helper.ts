import { DomainException, ErrorCode } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertAssetClassEnabled,
  isAssetClassEnabled,
} from './asset-class-enablement.helper';
import {
  type AssetLeafContext,
  decimalString,
  decodeCursor,
  encodeCursor,
  keysetAfterTime,
  keysetPage,
  leafCovers,
  pageSize,
} from './asset-stock-model.helper';
import {
  AssetStockModelPageQueryDto,
  AssetStockModelRegisterQueryDto,
} from './dto/asset-stock-model.dto';

type Db = Pick<
  PrismaService,
  'assets' | 'asset_ownership_transactions' | 'asset_custody_events'
>;

/**
 * FR-008: the legal owner of each asset comes from its latest approved
 * ownership transaction, then from the owner recorded at registration. It is
 * never inferred from custody (`assets.organization_id`).
 */
async function legalOwners(
  db: Db,
  tenantId: string,
  assets: { id: string; legal_owner_organization_id: string | null }[],
): Promise<Map<string, string | null>> {
  const owners = new Map<string, string | null>(
    assets.map((a) => [a.id, a.legal_owner_organization_id]),
  );
  if (assets.length === 0) return owners;
  const latest = await db.asset_ownership_transactions.findMany({
    where: { tenant_id: tenantId, asset_id: { in: assets.map((a) => a.id) } },
    orderBy: [{ asset_id: 'asc' }, { approved_at: 'desc' }],
    distinct: ['asset_id'],
    select: { asset_id: true, to_organization_id: true },
    take: assets.length,
  });
  for (const row of latest) owners.set(row.asset_id, row.to_organization_id);
  return owners;
}

/** Register state chip: the stored status, upper-cased; DISPOSED stays listed. */
function stateChip(status: string | null): string {
  return status ? status.trim().toUpperCase() : 'UNKNOWN';
}

/**
 * US-59.2 asset register (GET /assets/register). Keyset-paged inside the
 * caller's school leaves, filterable by class and school. Money is shown per
 * row with its own currency and is never totalled (INV-MONEY-002). Valuation is
 * reported as POLICY_MISSING ("unknown"), never zero, because no accounting
 * policy version exists (see asset-valuation.helper.ts).
 */
export async function readAssetRegister(
  db: Db,
  ctx: AssetLeafContext,
  query: AssetStockModelRegisterQueryDto,
) {
  if (query.classCode) assertAssetClassEnabled(query.classCode);
  if (query.organizationId && !leafCovers(ctx, query.organizationId)) {
    throw new DomainException(
      ErrorCode.ASSET_REGISTER_NOT_FOUND,
      'School not found.',
    );
  }
  const size = pageSize(query.limit);
  const where = {
    tenant_id: ctx.tenantId,
    organization_id: query.organizationId
      ? query.organizationId
      : { in: ctx.leafIds },
    ...(query.classCode
      ? {
          asset_categories: {
            tenant_id: ctx.tenantId,
            asset_class_code: query.classCode,
          },
        }
      : {}),
  };
  const [rows, total] = await Promise.all([
    db.assets.findMany({
      where: { ...where, ...keysetAfterTime('created_at', query.cursor) },
      orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      take: size + 1,
      select: {
        id: true,
        asset_code: true,
        asset_name: true,
        organization_id: true,
        legal_owner_organization_id: true,
        status: true,
        purchase_price: true,
        purchase_currency: true,
        custody_version: true,
        created_at: true,
        asset_categories: { select: { asset_class_code: true } },
      },
    }),
    db.assets.count({ where }),
  ]);
  const page = keysetPage(rows, size, (r) => r.created_at);
  const owners = await legalOwners(db, ctx.tenantId, page.items);
  return {
    items: page.items.map((a) => {
      const classCode = a.asset_categories?.asset_class_code ?? null;
      return {
        id: a.id,
        asset_code: a.asset_code,
        asset_name: a.asset_name,
        organization_id: a.organization_id,
        legal_owner_organization_id: owners.get(a.id) ?? null,
        class_code: classCode,
        state: stateChip(a.status),
        purchase: {
          amount: decimalString(a.purchase_price),
          currency: a.purchase_currency ?? null,
        },
        valuation_status: isAssetClassEnabled(classCode)
          ? 'POLICY_MISSING'
          : 'CLASS_NOT_ENABLED',
        custody_version: a.custody_version,
      };
    }),
    next_cursor: page.next_cursor,
    completeness: { returned: page.items.length, total },
  };
}

/**
 * US-59.2 custody history (GET /assets/:id/custody-history): the append-only
 * custody events of one asset held in the caller's leaves, keyset-paged by
 * version (page <= 100). The asset lookup carries the tenant and leaf
 * predicates; the events carry tenant and asset.
 */
export async function readCustodyHistory(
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
    select: { id: true, legal_owner_organization_id: true },
  });
  if (!asset) {
    throw new DomainException(
      ErrorCode.ASSET_REGISTER_NOT_FOUND,
      'Asset not found.',
    );
  }
  const size = pageSize(query.limit);
  const after = decodeCursor<{ v?: number }>(query.cursor);
  const rows = await db.asset_custody_events.findMany({
    where: {
      tenant_id: ctx.tenantId,
      asset_id: asset.id,
      ...(after && typeof after.v === 'number'
        ? { version_no: { gt: after.v } }
        : {}),
    },
    orderBy: { version_no: 'asc' },
    take: size + 1,
  });
  const items = rows.slice(0, size);
  const last = items[items.length - 1];
  const owners = await legalOwners(db, ctx.tenantId, [asset]);
  return {
    asset_id: asset.id,
    legal_owner_organization_id: owners.get(asset.id) ?? null,
    items: items.map((e) => ({
      id: e.id,
      version_no: e.version_no,
      event_type: e.event_type,
      handover_id: e.handover_id,
      organization_id: e.organization_id,
      created_by: e.created_by,
      created_at: e.created_at.toISOString(),
    })),
    next_cursor:
      rows.length > size && last ? encodeCursor({ v: last.version_no }) : null,
  };
}
