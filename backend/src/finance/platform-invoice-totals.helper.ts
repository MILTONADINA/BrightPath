import { Prisma } from '@prisma/client';
import { PLATFORM_DEFAULT_CURRENCY } from './currency-default';

type TotalRow = {
  bucket: 'paid' | 'pending' | 'overdue';
  currency: string | null;
  total_amount: unknown;
};

export interface PlatformInvoiceCurrencyTotal {
  currency: string;
  amount: string;
}

/**
 * Aggregate cross-tenant receivables against EACH billed tenant's local day.
 * `due_date` is @db.Date; one server-UTC cutoff is not a valid day authority for
 * a platform view spanning multiple IANA timezones.
 */
export async function readPlatformInvoiceTotals(
  prisma: Pick<Prisma.TransactionClient, '$queryRaw'>,
  now: Date,
): Promise<{
  paid: PlatformInvoiceCurrencyTotal[];
  pending: PlatformInvoiceCurrencyTotal[];
  overdue: PlatformInvoiceCurrencyTotal[];
}> {
  const rows = await prisma.$queryRaw<TotalRow[]>(Prisma.sql`
    WITH payment_coverage AS (
      SELECT
        p.tenant_id,
        p.invoice_id,
        COALESCE(p.currency, ${PLATFORM_DEFAULT_CURRENCY}) AS currency,
        SUM(p.amount) AS paid_amount
      FROM public.subscription_payments p
      WHERE LOWER(COALESCE(p.status, '')) = 'completed'
      GROUP BY p.tenant_id, p.invoice_id,
        COALESCE(p.currency, ${PLATFORM_DEFAULT_CURRENCY})
    ), balances AS (
      SELECT
        COALESCE(i.currency, ${PLATFORM_DEFAULT_CURRENCY}) AS currency,
        COALESCE(pc.paid_amount, 0) AS paid_amount,
        GREATEST(i.total_amount - COALESCE(pc.paid_amount, 0), 0) AS outstanding,
        i.due_date < (
            ${now}::timestamptz AT TIME ZONE COALESCE(
              (SELECT name FROM pg_timezone_names WHERE name = t.timezone),
              'UTC'
            )
          )::date AS is_overdue
      FROM public.subscription_invoices i
      JOIN public.tenants t ON t.id = i.tenant_id
      LEFT JOIN payment_coverage pc
        ON pc.tenant_id = i.tenant_id
       AND pc.invoice_id = i.id
       AND pc.currency = COALESCE(i.currency, ${PLATFORM_DEFAULT_CURRENCY})
      WHERE LOWER(COALESCE(i.status, '')) <> 'cancelled'
    ), classified AS (
      SELECT 'paid'::text AS bucket, currency, paid_amount AS total_amount
      FROM balances
      WHERE paid_amount > 0
      UNION ALL
      SELECT
        CASE WHEN is_overdue THEN 'overdue' ELSE 'pending' END AS bucket,
        currency,
        outstanding AS total_amount
      FROM balances
      WHERE outstanding > 0
    )
    SELECT bucket, currency, SUM(total_amount) AS total_amount
    FROM classified
    GROUP BY bucket, currency
    ORDER BY bucket, currency
  `);
  const bucket = (name: TotalRow['bucket']) =>
    rows
      .filter((row) => row.bucket === name)
      .map((row) => ({
        currency: row.currency ?? PLATFORM_DEFAULT_CURRENCY,
        amount: new Prisma.Decimal(
          (row.total_amount ?? 0) as Prisma.Decimal.Value,
        ).toFixed(2),
      }))
      .sort((left, right) => left.currency.localeCompare(right.currency));
  return {
    paid: bucket('paid'),
    pending: bucket('pending'),
    overdue: bucket('overdue'),
  };
}
