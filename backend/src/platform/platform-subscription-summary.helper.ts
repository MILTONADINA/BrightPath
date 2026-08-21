import { PrismaService } from '../prisma/prisma.service';

/**
 * Platform-wide subscription mix and renewal pipeline.
 *
 * The portal's Subscriptions & Entitlements page stated "Enterprise 12,
 * Professional 45, Basic 128" and "28 renewals this month" under headings that
 * assert measurement ("Active subscriptions by tier", "Upcoming renewals") —
 * all four typed straight into the JSX. The component issued no query at all,
 * so every operator on every deployment saw the same four numbers.
 *
 * Both figures come from rows the platform already has:
 *   tenants.subscription_tier   (String? @default("trial"))
 *   tenants.subscription_status (String? @default("active"))
 *   tenant_subscription.current_period_end (@db.Timestamptz)
 *
 * PLATFORM SCOPE, deliberately: this is the platform-admin surface, so the
 * counts span every tenant. Route authorization (@Roles(PLATFORM_ADMIN)) is
 * what keeps it out of a school admin's hands — there is no tenant_id to
 * filter by here, and adding one would make the page answer a question nobody
 * asked.
 */
export interface PlatformSubscriptionSummary {
  /** One entry per tier actually in use, highest count first. */
  planMix: Array<{ tier: string; count: number }>;
  /** Subscriptions whose current period ends inside this calendar month. */
  renewalsThisMonth: number;
  /** Total tenants counted, so the UI can render an honest empty state. */
  activeTenants: number;
}

const INACTIVE_SUBSCRIPTION_STATUSES = ['cancelled', 'canceled', 'expired'];

export async function platformSubscriptionSummary(
  prisma: PrismaService,
  now: Date = new Date(),
): Promise<PlatformSubscriptionSummary> {
  const monthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
  );
  const nextMonthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1),
  );

  const [byTier, renewalsThisMonth] = await Promise.all([
    prisma.tenants.groupBy({
      by: ['subscription_tier'],
      where: {
        // The platform's own decommission path writes `status` and `is_active`
        // (platform-tenant-decommission.helper.ts) and leaves
        // subscription_status untouched — in fact NOTHING in the backend ever
        // writes subscription_status, so a filter on it alone excludes nobody
        // and a decommissioned school kept its tier bucket under a heading
        // that reads "Active subscriptions by tier".
        status: { not: 'decommissioned' },
        // `not: false` rather than `true`: the column is nullable with a true
        // default, and `is_active: true` would drop every row that predates it.
        is_active: { not: false },
        OR: [
          { subscription_status: null },
          {
            subscription_status: { notIn: INACTIVE_SUBSCRIPTION_STATUSES },
          },
        ],
      },
      _count: { id: true },
    }),
    prisma.tenant_subscription.count({
      where: {
        current_period_end: { gte: monthStart, lt: nextMonthStart },
        status: { notIn: INACTIVE_SUBSCRIPTION_STATUSES },
      },
    }),
  ]);

  const planMix = byTier
    .map((row) => ({
      // The column is nullable; an unset tier is 'trial' by the schema default,
      // not a nameless bucket.
      tier: row.subscription_tier ?? 'trial',
      count: row._count.id,
    }))
    .sort((a, b) => b.count - a.count || a.tier.localeCompare(b.tier));

  return {
    planMix,
    renewalsThisMonth,
    activeTenants: planMix.reduce((sum, row) => sum + row.count, 0),
  };
}
