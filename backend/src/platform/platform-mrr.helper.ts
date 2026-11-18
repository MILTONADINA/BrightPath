import { Prisma } from '@prisma/client';
import { explicitCurrencyOrNull } from '../finance/currency-default';
import { PrismaService } from '../prisma/prisma.service';
import { exactDecimal, fixedMoney } from './revenue-math.util';

type HistoricalMrrRow = {
  currency: string | null;
  mrr: unknown;
};

export interface HistoricalMrr {
  /** Exact MRR in `currency`; '0.00' when no single explicit unit applies. */
  mrr: string;
  /** FR-009: the explicit unit of `mrr`, or null when none can be named. */
  currency: string | null;
  unconvertedCurrencies: string[];
  /** Invoices with no recorded currency: excluded from `mrr`, never defaulted. */
  unresolvedCurrencyRows: boolean;
}

/** Exact active-catalog MRR from integer minor-unit plan prices. */
export function sumCatalogMrr(
  rows: Array<{
    plan_catalog: {
      monthly_price_cents: number; // justified: Prisma Int minor units, exactly converted to bigint below.
    } | null;
  }>,
): Prisma.Decimal {
  const cents = rows.reduce<bigint>(
    (sum, row) => sum + BigInt(row.plan_catalog?.monthly_price_cents ?? 0),
    0n,
  );
  return new Prisma.Decimal(cents.toString()).div(100);
}

/**
 * Previous calendar month's recurring BrightPath subscription charges.
 *
 * `subscription_invoices` is the platform-to-tenant ledger. FR-009: no unit is
 * compiled in. The figure is reported in `reportingCurrency` when the caller
 * names one, otherwise in the ONE explicit currency present; with several
 * currencies and no named unit, every currency is listed as unconverted and
 * nothing is summed across units. Rows with no recorded currency are excluded
 * and flagged, never folded into USD. An invoice contributes its monthly-normalised pre-tax amount
 * when its billed period overlaps the previous month. Explicit OVG invoices
 * are usage overages, not recurring plan revenue, and cancelled/void invoices
 * are not commitments.
 */
export async function loadPreviousSubscriptionMrr(
  prisma: PrismaService,
  now = new Date(),
  reportingCurrency: string | null = null,
): Promise<HistoricalMrr> {
  const monthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1),
  );
  const monthEnd = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
  );
  const rows = await prisma.$queryRaw<HistoricalMrrRow[]>(Prisma.sql`
    SELECT UPPER(BTRIM(si.currency)) AS currency,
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
    GROUP BY UPPER(BTRIM(si.currency))
  `);

  return foldHistoricalMrr(rows, reportingCurrency);
}

/** Pure fold of the per-currency MRR rows; exported for the FR-009 test. */
export function foldHistoricalMrr(
  rows: HistoricalMrrRow[],
  reportingCurrency: string | null,
): HistoricalMrr {
  const explicit = new Map<string, Prisma.Decimal>();
  let unresolvedCurrencyRows = false;
  for (const row of rows) {
    const code = explicitCurrencyOrNull(row.currency);
    if (!code) {
      unresolvedCurrencyRows = true;
      continue;
    }
    explicit.set(
      code,
      (explicit.get(code) ?? new Prisma.Decimal(0)).plus(
        exactDecimal(row.mrr ?? 0),
      ),
    );
  }
  const named = explicitCurrencyOrNull(reportingCurrency);
  const target =
    named ?? (explicit.size === 1 ? [...explicit.keys()][0] : null);
  const unconvertedCurrencies = [...explicit.keys()]
    .filter((code) => code !== target)
    .sort();
  return {
    mrr: fixedMoney(
      (target && explicit.get(target)) || new Prisma.Decimal(0),
    ),
    currency: target,
    unconvertedCurrencies,
    unresolvedCurrencyRows,
  };
}
