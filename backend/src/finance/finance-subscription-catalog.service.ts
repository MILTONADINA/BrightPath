import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  fixedMoneyFromMinorUnits,
  minorUnitsFromMoney,
} from './exact-decimal.helper';

const money = (value: unknown): string => {
  const minor = minorUnitsFromMoney(value ?? 0);
  if (minor === null) {
    throw new ConflictException(
      'Subscription catalog contains malformed money',
    );
  }
  return fixedMoneyFromMinorUnits(minor);
};
const pageBounds = (page = 1, limit = 100) => {
  const take = Math.min(Math.max(Math.trunc(limit) || 100, 1), 100);
  const currentPage = Math.max(Math.trunc(page) || 1, 1);
  return { take, currentPage, skip: (currentPage - 1) * take };
};

/**
 * Global subscription catalog (plans + addons — no tenant scope) and the
 * platform-admin tenant list. Plans/addons are readable by any authenticated
 * user; the tenant list is gated to PLATFORM_ADMIN at the controller.
 */
@Injectable()
export class FinanceSubscriptionCatalogService {
  constructor(private readonly prisma: PrismaService) {}

  async listPlans() {
    const rows = await this.prisma.subscription_plans.findMany({
      where: { is_active: true },
      take: 200,
      orderBy: { price_monthly: 'asc' },
    });
    return rows.map((p) => ({
      id: p.id,
      name: p.name,
      code: p.code,
      description: p.description ?? undefined,
      tier: p.tier,
      price_monthly: money(p.price_monthly),
      price_annually: money(p.price_annually),
      // FR-009: subscription_plans has no currency column, so the unit is
      // unresolved (null) rather than a compiled-in USD. Open question F19-CUR-02.
      currency: null,
      max_students: p.max_students ?? undefined,
      max_staff: p.max_staff ?? undefined,
    }));
  }

  async listAddons() {
    const rows = await this.prisma.subscription_addons.findMany({
      where: { is_active: true },
      take: 200,
      orderBy: { price_monthly: 'asc' },
    });
    return rows.map((a) => this.presentAddon(a));
  }

  async createAddon(dto: {
    name: string;
    description?: string;
    addon_type?: string;
    price: string;
  }) {
    // `code` is NOT-NULL with no form field — derive a stable slug from the name.
    const code = dto.name
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40);
    const row = await this.prisma.subscription_addons.create({
      data: {
        name: dto.name,
        code: code || 'ADDON',
        description: dto.description,
        unit_type: dto.addon_type,
        price_monthly: dto.price,
      },
    });
    return this.presentAddon(row);
  }

  private presentAddon(a: {
    id: string;
    name: string;
    description: string | null;
    unit_type: string | null;
    price_monthly: unknown;
  }) {
    return {
      id: a.id,
      name: a.name,
      description: a.description ?? undefined,
      addon_type: a.unit_type ?? undefined,
      price: money(a.price_monthly),
      // FR-009: subscription_addons has no currency column (see listPlans).
      currency: null,
      billing_cycle: 'monthly' as const,
    };
  }

  /** PLATFORM_ADMIN: one truthful page of the cross-tenant denominator. */
  async listTenants(page = 1, limit = 100) {
    const { take, currentPage, skip } = pageBounds(page, limit);
    return this.prisma.$transaction(
      async (tx) => {
        const [total, rows] = await Promise.all([
          tx.tenants.count(),
          tx.tenants.findMany({
            skip,
            take,
            orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
            select: {
              id: true,
              name: true,
              status: true,
              subscription_tier: true,
              created_at: true,
            },
          }),
        ]);
        const data = rows.map((t) => ({
          id: t.id,
          name: t.name,
          plan: t.subscription_tier ?? undefined,
          status: t.status,
          created_at: t.created_at,
        }));
        return {
          data,
          meta: {
            total,
            page: currentPage,
            limit: take,
            hasMore: skip + data.length < total,
          },
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  /** PLATFORM_ADMIN: cross-tenant plan instances for churn numerators. */
  async listPlatformPlanInstances(page = 1, limit = 100) {
    const { take, currentPage, skip } = pageBounds(page, limit);
    return this.prisma.$transaction(
      async (tx) => {
        const [total, rows] = await Promise.all([
          tx.plan_instances.count(),
          tx.plan_instances.findMany({
            skip,
            take,
            orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          }),
        ]);
        const ids = [
          ...new Set(rows.map((row) => row.plan_definition_id).filter(Boolean)),
        ] as string[];
        const definitions = ids.length
          ? await tx.plan_definitions.findMany({
              // prisma-scan-allow-unbounded: ids are deduplicated from this
              // transaction's <=100 capped plan-instance page.
              where: { id: { in: ids } },
              select: { id: true, name: true },
            })
          : [];
        const names = new Map(definitions.map((row) => [row.id, row.name]));
        const data = rows.map((row) => ({
          id: row.id,
          tenant_id: row.tenant_id,
          plan_id: row.plan_definition_id ?? '',
          plan_name: row.plan_definition_id
            ? (names.get(row.plan_definition_id) ?? '')
            : '',
          start_date: row.started_at,
          end_date: row.expires_at ?? undefined,
          status: row.status ?? 'active',
        }));
        return {
          data,
          meta: {
            total,
            page: currentPage,
            limit: take,
            hasMore: skip + data.length < total,
          },
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }
}
