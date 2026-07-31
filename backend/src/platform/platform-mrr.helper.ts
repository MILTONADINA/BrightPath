import { Prisma } from '@prisma/client';
import { PLATFORM_DEFAULT_CURRENCY } from '../finance/currency-default';
import { PrismaService } from '../prisma/prisma.service';
import { round2 } from './revenue-math.util';

type HistoricalMrrRow = {
  currency: string | null;
  mrr: unknown;
};

export interface HistoricalMrr {
  mrr: number;
  currency: string;
  unconvertedCurrencies: string[];
}

/**
 * Previous calendar month's recurring BrightPath subscription charges.
 *
 * `subscription_invoices` is the platform-to-tenant ledger (USD by schema),
 * unlike `payments`, which is each school's parent-fee collection ledger and
 * defaults to KES. An invoice contributes its monthly-normalised pre-tax amount
 * when its billed period overlaps the previous month. Explicit OVG invoices
 * are usage overages, not recurring plan revenue, and cancelled/void invoices
 * are not commitments.
 */
export async function loadPreviousSubscriptionMrr(
  prisma: PrismaService,
  now = new Date(),
): Promise<HistoricalMrr> {
  const monthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1),
  );
  const monthEnd = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
  );
  const rows = await prisma.$queryRaw<HistoricalMrrRow[]>(Prisma.sql`
    SELECT UPPER(COALESCE(si.currency, ${PLATFORM_DEFAULT_CURRENCY})) AS currency,
           COALESCE(SUM(
             si.amount / GREATEST(
               1,
               ROUND(
                 ((si.billing_period_end - si.billing_period_start) + 1)::numeric
                 / (365.25 / 12)
               )
             )
           ), 0) AS mrr
    FROM subscription_invoices si
    WHERE si.billing_period_start < ${monthEnd}::date
      AND si.billing_period_end >= ${monthStart}::date
      AND COALESCE(si.status, 'draft') NOT IN ('cancelled', 'void')
      AND si.invoice_number NOT LIKE 'OVG-%'
    GROUP BY UPPER(COALESCE(si.currency, ${PLATFORM_DEFAULT_CURRENCY}))
  `);

  let mrr = 0;
  const unconvertedCurrencies: string[] = [];
  for (const row of rows) {
    const currency = (row.currency || PLATFORM_DEFAULT_CURRENCY).toUpperCase();
    if (currency === PLATFORM_DEFAULT_CURRENCY) mrr += Number(row.mrr ?? 0);
    else unconvertedCurrencies.push(currency);
  }
  return {
    mrr: round2(mrr),
    currency: PLATFORM_DEFAULT_CURRENCY,
    unconvertedCurrencies: [...new Set(unconvertedCurrencies)].sort(),
  };
}
