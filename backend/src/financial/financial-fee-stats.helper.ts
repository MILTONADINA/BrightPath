import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { computeInvoiceStats } from '../finance/invoice-stats.helper';

/**
 * DB-side fee statistics in the tenant's configured currency.
 *
 * Invoice amounts are not comparable across currencies. Summing a KES 100 row
 * and a USD 100 row as the scalar "200" produces a dashboard number with no
 * valid monetary unit. A tenant has one configured reporting currency, so the
 * legacy scalar response is restricted to that unit (including NULL only for
 * KES, because KES is the invoices schema default).
 */
export async function feeStatsForTenant(
  prisma: PrismaService,
  tenantId: string,
  scope?: ActorOrganizationScope,
) {
  // Both public stats routes intentionally share one implementation. This
  // preserves one real-invoice cohort, one currency scope, one MVCC statement
  // snapshot, and the fixed-2 string money contract on every surface.
  return computeInvoiceStats(prisma, tenantId, {}, scope);
}
