import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { isExpired } from '../asset-stock-expiry.helper';
import {
  clampJourneyLimit,
  resolveJourneyScope,
  scopeWhere,
} from './asj-context.helper';
import { parseAsOf } from './asj-reports.helper';
import { assertReportFieldsAuthorized } from './asj-reports-identity.helper';
import {
  stockReportRows,
  type StockLotGroup,
  type StockUnitSum,
} from './asj-reports-stock-rows.helper';
import type { AssetJourneyReportQueryDto } from './dto/asj-reports.dto';

/** Bounds on the per-page reads; reaching one is reported, never hidden. */
export const STOCK_REPORT_LOT_GROUPS_PER_ITEM = 50;
export const STOCK_REPORT_VARIANCES_PER_ITEM = 20;

/**
 * Expiry classes have no table yet (adding one needs a migration), so the
 * report names them as not catalogued instead of inventing a class.
 */
export const STOCK_REPORT_NOT_CATALOGUED = Object.freeze(['expiry_classes']);

/**
 * FR-010 stock/lot/expiry/reservation/variance report, read from the Feature
 * 59 ledger as of `asOf`. A page covers at most `limit` items (keyset on the
 * item id); each item is reported once per unit and units are never summed
 * together. Per lot (with its recorded expiry) the signed ON_HAND,
 * IN_TRANSIT and QUARANTINED sums are exact decimal strings, and a lot is
 * expired when its expiry date is before the as-of UTC day (the issue rule).
 * Reservations held at `asOf` are committed per item and unit (reservations
 * name no lot); a variance with no correction at `asOf` is open. Identity
 * fields deny before any read, and every read carries tenant + school leaf.
 */
export async function stockReport(
  prisma: PrismaService,
  actorId: string,
  query: AssetJourneyReportQueryDto,
) {
  assertReportFieldsAuthorized(query.fields);
  const scope = await resolveJourneyScope(
    prisma,
    actorId,
    'asset.report.view',
    query.organizationId,
  );
  const asOf = parseAsOf(query.asOf, new Date());
  const where = scopeWhere(scope);
  const take = clampJourneyLimit(query.limit);
  const movementWhere = { ...where, occurred_at: { lte: asOf } };
  const items = await prisma.stock_movements.groupBy({
    by: ['item_id'],
    where: {
      ...movementWhere,
      ...(query.cursor ? { item_id: { gt: query.cursor } } : {}),
    },
    orderBy: { item_id: 'asc' },
    take: take + 1,
  });
  const hasMore = items.length > take;
  const ids = items.slice(0, take).map((i) => i.item_id);
  const lotCap = ids.length * STOCK_REPORT_LOT_GROUPS_PER_ITEM;
  const varianceCap = ids.length * STOCK_REPORT_VARIANCES_PER_ITEM;
  const [lots, held, variances] = ids.length
    ? await Promise.all([
        prisma.stock_movements.groupBy({
          by: ['item_id', 'unit', 'lot', 'expiry', 'bucket'],
          where: { ...movementWhere, item_id: { in: ids } },
          _sum: { quantity: true },
          orderBy: [
            { item_id: 'asc' },
            { unit: 'asc' },
            { lot: 'asc' },
            { expiry: 'asc' },
            { bucket: 'asc' },
          ],
          take: lotCap,
        }),
        prisma.stock_reservations.groupBy({
          by: ['item_id', 'unit'],
          where: {
            ...where,
            item_id: { in: ids },
            created_at: { lte: asOf },
            OR: [{ state: 'HELD' }, { resolved_at: { gt: asOf } }],
          },
          _sum: { quantity: true },
          orderBy: [{ item_id: 'asc' }, { unit: 'asc' }],
          take: lotCap,
        }),
        prisma.stock_variances.findMany({
          where: { ...where, item_id: { in: ids }, created_at: { lte: asOf } },
          select: {
            id: true,
            item_id: true,
            unit: true,
            variance_quantity: true,
          },
          orderBy: { id: 'asc' },
          take: varianceCap,
        }),
      ])
    : [[], [], []];
  const corrected = new Set(
    variances.length
      ? (
          await prisma.stock_corrections.findMany({
            where: {
              ...where,
              variance_id: { in: variances.map((v) => v.id) },
              created_at: { lte: asOf },
            },
            select: { variance_id: true },
            take: variances.length,
          })
        ).map((c) => c.variance_id)
      : [],
  );
  const open: StockUnitSum[] = variances
    .filter((v) => !corrected.has(v.id))
    .map((v) => ({ ...v, quantity: v.variance_quantity }));
  const data = stockReportRows(
    ids,
    lots.map((g: Omit<StockLotGroup, 'expired'>) => ({
      ...g,
      expired: isExpired(g.expiry, asOf),
    })),
    held.map((h) => ({
      item_id: h.item_id,
      unit: h.unit,
      quantity: h._sum?.quantity ?? new Prisma.Decimal(0),
    })),
    open,
  );
  return {
    cohort: { organizationId: scope.organizationId, asOf: asOf.toISOString() },
    completeness: {
      lotGroupsTruncated: ids.length > 0 && lots.length >= lotCap,
      variancesTruncated: ids.length > 0 && variances.length >= varianceCap,
      notCatalogued: [...STOCK_REPORT_NOT_CATALOGUED],
      sourceVersion: 'stock_movements.occurred_at',
    },
    data,
    meta: {
      limit: take,
      hasMore,
      nextCursor: hasMore ? (ids.at(-1) ?? null) : null,
    },
  };
}
