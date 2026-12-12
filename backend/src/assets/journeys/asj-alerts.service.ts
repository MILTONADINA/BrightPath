import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  resolveActorCapabilityOrganizationScope,
  scopeCoversOrganization,
} from '../../common/organization-scope.helper';
import { resolveTenantLocalDate } from '../../common/tenant-timezone.util';
import { clampJourneyLimit } from './asj-context.helper';
import {
  ALERT_RECIPIENT_ROLES,
  ALERT_SCAN_CAP,
  EXPIRY_WARNING_DAYS,
  addDays,
  calendarDay,
  effectiveReorderLevel,
  expiryWarningDays,
  isLowStock,
  type AlertRow,
} from './asj-alerts.helper';

interface LotRow {
  item_id: string;
  item_name: string;
  unit: string | null;
  lot: string | null;
  expiry: Date | string | null;
  quantity: Prisma.Decimal.Value;
}

interface StockRow {
  id: string;
  item_name: string;
  unit: string;
  quantity: Prisma.Decimal.Value;
  reorder_level: Prisma.Decimal.Value | null;
}

/**
 * FR-016 stock and expiry alerts for the school administrator. Read-only: this
 * service has no write path, so an alert can never order, pay or change stock.
 * Every query names the tenant and the school leaf (Prisma bypasses RLS).
 */
@Injectable()
export class AssetJourneyAlertsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    actorId: string,
    organizationId: string,
    tenantId: string | null | undefined,
    page = 1,
    limit?: number,
    now: Date = new Date(),
  ) {
    const authorizedTenantId = await this.authorize(
      actorId,
      organizationId,
      tenantId,
    );
    const today = await resolveTenantLocalDate(
      this.prisma,
      authorizedTenantId,
      now,
    );
    const [low, expiring] = await Promise.all([
      this.lowStock(authorizedTenantId, organizationId),
      this.expiring(authorizedTenantId, organizationId, today),
    ]);
    const all = [...expiring.rows, ...low.rows];
    const take = clampJourneyLimit(limit);
    const start = (Math.max(page, 1) - 1) * take;
    return {
      data: all.slice(start, start + take),
      meta: {
        page: Math.max(page, 1),
        limit: take,
        total: all.length,
        hasMore: start + take < all.length,
        truncated: low.truncated || expiring.truncated,
      },
    };
  }

  /** Administrator of this school (or tenant-wide admin); foreign school 404. */
  private async authorize(
    actorId: string,
    organizationId: string,
    tenantId: string | null | undefined,
  ): Promise<string> {
    if (!actorId || !tenantId) {
      throw new ForbiddenException('The caller has no tenant');
    }
    const profile = await this.prisma.profiles.findUnique({
      where: { id: actorId, tenant_id: tenantId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new ForbiddenException('The caller has no tenant');
    }
    const scope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      profile.tenant_id,
      actorId,
      ALERT_RECIPIENT_ROLES,
    );
    if (!scopeCoversOrganization(scope, organizationId)) {
      throw new NotFoundException({ code: ErrorCode.RESOURCE_NOT_FOUND });
    }
    return profile.tenant_id;
  }

  private async lowStock(tenantId: string, organizationId: string) {
    // Same store-item identity and signed ON_HAND source as expiry alerts.
    // Neither the admin inventory board nor a legacy stored balance is stock.
    const items = await this.prisma.$queryRaw<StockRow[]>(Prisma.sql`
      SELECT i.id, i.name AS item_name, i.unit,
             i.min_stock_level AS reorder_level,
             COALESCE(SUM(m.quantity), 0) AS quantity
      FROM public.store_items i
      LEFT JOIN public.stock_movements m
        ON m.item_id = i.id AND m.tenant_id = i.tenant_id
       AND m.organization_id = i.organization_id
       AND m.unit = i.unit AND m.bucket = 'ON_HAND'
      WHERE i.tenant_id = ${tenantId}::uuid
        AND i.organization_id = ${organizationId}::uuid
        AND i.is_active IS NOT FALSE
      GROUP BY i.id, i.name, i.unit, i.min_stock_level
      ORDER BY i.id ASC
      LIMIT ${ALERT_SCAN_CAP + 1}
    `);
    const rows: AlertRow[] = items
      .slice(0, ALERT_SCAN_CAP)
      .filter((i) => isLowStock(i.quantity, i.reorder_level))
      .map((i) => ({
        kind: 'LOW_STOCK',
        item_id: i.id,
        item_name: i.item_name,
        unit: i.unit,
        quantity: String(i.quantity),
        reorder_level: effectiveReorderLevel(i.reorder_level),
        lot: null,
        expiry: null,
        days_to_expiry: null,
      }));
    return { rows, truncated: items.length > ALERT_SCAN_CAP };
  }

  private async expiring(
    tenantId: string,
    organizationId: string,
    today: string,
  ) {
    const from = today;
    const to = addDays(today, EXPIRY_WARNING_DAYS);
    const lots = await this.prisma.$queryRaw<LotRow[]>(Prisma.sql`
      SELECT m.item_id, i.name AS item_name, m.unit, m.lot, m.expiry,
             SUM(m.quantity) AS quantity
      FROM public.stock_movements m
      JOIN public.store_items i
        ON i.id = m.item_id AND i.tenant_id = m.tenant_id
       AND i.organization_id = m.organization_id
      WHERE m.tenant_id = ${tenantId}::uuid
        AND m.organization_id = ${organizationId}::uuid
        AND m.bucket = 'ON_HAND'
        AND m.expiry IS NOT NULL
        AND m.expiry >= ${from}::date
        AND m.expiry <= ${to}::date
        AND i.is_active IS NOT FALSE
      GROUP BY m.item_id, i.name, m.unit, m.lot, m.expiry
      HAVING SUM(m.quantity) > 0
      ORDER BY m.expiry ASC, m.item_id ASC, m.lot ASC NULLS FIRST
      LIMIT ${ALERT_SCAN_CAP + 1}
    `);
    const rows: AlertRow[] = [];
    for (const lot of lots.slice(0, ALERT_SCAN_CAP)) {
      const expiry = calendarDay(lot.expiry);
      const days = expiry === null ? null : expiryWarningDays(expiry, today);
      if (expiry === null || days === null) continue;
      rows.push({
        kind: 'EXPIRING_SOON',
        item_id: lot.item_id,
        item_name: lot.item_name,
        unit: lot.unit,
        quantity: String(lot.quantity),
        reorder_level: null,
        lot: lot.lot,
        expiry,
        days_to_expiry: days,
      });
    }
    return { rows, truncated: lots.length > ALERT_SCAN_CAP };
  }
}
