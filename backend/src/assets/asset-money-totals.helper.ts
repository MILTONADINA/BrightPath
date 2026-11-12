import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface PurchaseValueTotal {
  /** ISO-4217 code of this group, or null for priced assets with no currency. */
  currency: string | null;
  /** Exact decimal total for this currency; null (unknown) when currency is null. */
  total: string | null;
  assetCount: number;
}

/** The single delegate method the aggregation needs (keeps tests typed, no casts). */
export interface PurchaseValueClient {
  assets: Pick<PrismaService['assets'], 'groupBy'>;
}

/**
 * FR-015 (BP-BLUEPRINT-0751-001, SC-005): purchase value is aggregated per
 * currency in the database. Priced assets are grouped by their own currency,
 * so no total adds amounts in different currencies. A priced asset with no
 * currency is reported as unknown (total null), never summed or shown as zero.
 */
export async function purchaseValueByCurrency(
  prisma: PurchaseValueClient,
  where: Prisma.assetsWhereInput,
): Promise<PurchaseValueTotal[]> {
  const groups = await prisma.assets.groupBy({
    by: ['purchase_currency'],
    where: { ...where, purchase_price: { not: null } },
    _sum: { purchase_price: true },
    _count: { _all: true },
  });
  return groups.map((group) => ({
    currency: group.purchase_currency,
    total:
      group.purchase_currency === null
        ? null
        : (group._sum.purchase_price ?? new Prisma.Decimal(0)).toFixed(2),
    assetCount: group._count._all,
  }));
}
