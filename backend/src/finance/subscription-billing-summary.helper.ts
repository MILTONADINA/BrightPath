import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveTenantTimezone,
  tenantWallClockToUtc,
} from '../common/tenant-timezone.util';
import { PLATFORM_DEFAULT_CURRENCY } from './currency-default';

type AmountRow = {
  currency: string | null;
  total_paid: unknown;
  this_month_paid: unknown;
  pending_amount: unknown;
};

function monthStart(timezone: string, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(now);
  const read = (type: string) =>
    parts.find((part) => part.type === type)?.value;
  return tenantWallClockToUtc(
    timezone,
    `${read('year')}-${read('month')}-01T00:00:00`,
  );
}

const exact = (value: unknown) =>
  new Prisma.Decimal((value ?? 0) as Prisma.Decimal.Value).toFixed(2);

export async function subscriptionBillingSummary(
  prisma: PrismaService,
  userId: string,
) {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  const tenantId = profile?.tenant_id;
  if (!tenantId) {
    return {
      totalInvoices: 0,
      paidInvoices: 0,
      pendingInvoices: 0,
      overdueInvoices: 0,
      amountsByCurrency: [],
    };
  }

  const timezone = await resolveTenantTimezone(prisma, tenantId);
  const [statusGroups, amounts] = await Promise.all([
    prisma.subscription_invoices.groupBy({
      by: ['status'],
      where: { tenant_id: tenantId },
      _count: { _all: true },
    }),
    prisma.$queryRaw<AmountRow[]>(Prisma.sql`
      WITH completed AS (
        SELECT invoice_id, COALESCE(currency, ${PLATFORM_DEFAULT_CURRENCY}) AS currency,
               amount, COALESCE(processed_at, created_at) AS settled_at
        FROM subscription_payments
        WHERE tenant_id = ${tenantId}::uuid AND status = 'completed'
      ), revenue AS (
        SELECT currency, amount, settled_at FROM completed
        UNION ALL
        SELECT COALESCE(i.currency, ${PLATFORM_DEFAULT_CURRENCY}), i.total_amount, i.paid_at
        FROM subscription_invoices i
        WHERE i.tenant_id = ${tenantId}::uuid AND i.status = 'paid'
          AND NOT EXISTS (SELECT 1 FROM completed p WHERE p.invoice_id = i.id)
      ), paid AS (
        SELECT currency, SUM(amount) AS total_paid,
               SUM(amount) FILTER (WHERE settled_at >= ${monthStart(timezone)}) AS this_month_paid
        FROM revenue GROUP BY currency
      ), invoice_paid AS (
        SELECT invoice_id, SUM(amount) AS amount_paid
        FROM completed WHERE invoice_id IS NOT NULL GROUP BY invoice_id
      ), pending AS (
        SELECT COALESCE(i.currency, ${PLATFORM_DEFAULT_CURRENCY}) AS currency,
               SUM(GREATEST(i.total_amount - COALESCE(p.amount_paid, 0), 0)) AS pending_amount
        FROM subscription_invoices i LEFT JOIN invoice_paid p ON p.invoice_id = i.id
        WHERE i.tenant_id = ${tenantId}::uuid
          AND i.status IN ('pending', 'overdue', 'partial')
        GROUP BY COALESCE(i.currency, ${PLATFORM_DEFAULT_CURRENCY})
      ), currencies AS (
        SELECT currency FROM paid UNION SELECT currency FROM pending
      )
      SELECT c.currency, COALESCE(p.total_paid, 0) AS total_paid,
             COALESCE(p.this_month_paid, 0) AS this_month_paid,
             COALESCE(n.pending_amount, 0) AS pending_amount
      FROM currencies c LEFT JOIN paid p USING (currency) LEFT JOIN pending n USING (currency)
      ORDER BY c.currency
    `),
  ]);
  const count = (status: string) =>
    statusGroups.find((group) => group.status === status)?._count._all ?? 0;
  return {
    totalInvoices: statusGroups.reduce(
      (sum, group) => sum + group._count._all,
      0,
    ),
    paidInvoices: count('paid'),
    pendingInvoices: count('pending'),
    overdueInvoices: count('overdue'),
    amountsByCurrency: amounts.map((row) => ({
      currency: row.currency ?? PLATFORM_DEFAULT_CURRENCY,
      totalRevenue: exact(row.total_paid),
      thisMonthRevenue: exact(row.this_month_paid),
      pendingAmount: exact(row.pending_amount),
    })),
  };
}
