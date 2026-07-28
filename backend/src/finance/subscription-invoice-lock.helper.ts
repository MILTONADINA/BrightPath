import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PLATFORM_DEFAULT_CURRENCY } from './currency-default';

const decimal = (value: unknown): Prisma.Decimal => {
  if (value instanceof Prisma.Decimal) return value;
  if (typeof value === 'string' || typeof value === 'number') {
    return new Prisma.Decimal(value);
  }
  return new Prisma.Decimal(0);
};

/**
 * Minimal structural view of the transaction client — just the raw-query escape
 * hatch this helper needs, so callers can pass a `$transaction` tx without the
 * helper depending on the full PrismaClient surface (and so the spec can mock
 * it with one function).
 */
export interface RawTx {
  $queryRaw<T = unknown>(
    query: TemplateStringsArray | Prisma.Sql,
    ...values: unknown[]
  ): Promise<T>;
}

/**
 * Take a row-level write lock on a subscription invoice for the rest of the
 * transaction.
 *
 * Why this exists: settleSubscriptionPayment inserts a payment row and then
 * recomputes coverage by aggregating ALL completed payments for the invoice.
 * That aggregate runs at READ COMMITTED, so two partial payments landing
 * concurrently each fail to see the other's still-uncommitted insert. Both
 * conclude `paid < total`, both write `status: 'partial'`, and the later commit
 * additionally resets `paid_at` to null — so an invoice whose payments DO cover
 * it in full stays unsettled forever, with no error anywhere. Money is
 * received, the customer is not credited.
 *
 * `FOR UPDATE` on the invoice row makes the second transaction wait until the
 * first commits, after which its aggregate sees the complete payment set and
 * settles correctly. Locking the INVOICE (not the payments) is what serializes
 * them: the payment rows being inserted do not exist yet to be locked.
 *
 * tenant_id is in the predicate because backend Prisma connects as service_role
 * and bypasses RLS — an id-only lock would reach across tenants.
 */
export async function lockSubscriptionInvoice(
  tx: RawTx,
  invoiceId: string,
  tenantId: string,
): Promise<void> {
  await tx.$queryRaw(Prisma.sql`
    SELECT id FROM public.subscription_invoices
    WHERE id = ${invoiceId}::uuid AND tenant_id = ${tenantId}::uuid
    FOR UPDATE
  `);
}

/**
 * Prisma's own transaction type. A hand-rolled structural interface does NOT
 * work here: Prisma's `aggregate`/`updateMany` are generic over their args, so
 * a loosened `(args: unknown)` signature is not assignable from the real
 * client and tsc rejects the call.
 */
export type CoverageTx = Prisma.TransactionClient;

function paymentCurrencyWhere(currency: string) {
  return currency === PLATFORM_DEFAULT_CURRENCY
    ? {
        OR: [{ currency: PLATFORM_DEFAULT_CURRENCY }, { currency: null }],
      }
    : { currency };
}

/**
 * Validate a subscription payment against every earlier completed payment while
 * the caller holds the invoice row lock. A numeric overpayment otherwise posts
 * successfully and drives the platform-billing balance negative. Currency is
 * invoice-derived: adding a USD row to a KES invoice must not settle it merely
 * because the two numeric amounts happen to match.
 */
export async function assertSubscriptionPaymentWithinBalance(
  tx: CoverageTx,
  args: {
    tenantId: string;
    invoiceId: string;
    total: unknown;
    amount: unknown;
    currency: string | null;
  },
): Promise<string> {
  const currency = args.currency ?? PLATFORM_DEFAULT_CURRENCY;
  const groups = await tx.subscription_payments.groupBy({
    by: ['currency'],
    where: {
      tenant_id: args.tenantId,
      invoice_id: args.invoiceId,
      status: 'completed',
    },
    _sum: { amount: true },
  });
  let paid = new Prisma.Decimal(0);
  for (const group of groups) {
    const groupCurrency = group.currency ?? PLATFORM_DEFAULT_CURRENCY;
    if (groupCurrency !== currency) {
      throw new BadRequestException(
        `Existing ${groupCurrency} payment cannot settle a ${currency} subscription invoice`,
      );
    }
    paid = paid.add(decimal(group._sum.amount));
  }
  const total = decimal(args.total);
  const amount = decimal(args.amount);
  const remaining = total.sub(paid);
  if (amount.greaterThan(remaining)) {
    throw new BadRequestException(
      `Payment amount ${amount.toFixed(2)} exceeds subscription invoice balance ${Prisma.Decimal.max(remaining, 0).toFixed(2)}`,
    );
  }
  return currency;
}

/**
 * Recompute an invoice's settled state from ALL its completed payments.
 *
 * Deliberately aggregates the full set rather than adding this payment's amount
 * to a running total, so a sequence of partials settles the invoice exactly
 * when they cover it. MUST be called only after lockSubscriptionInvoice has
 * serialized the transaction — see that function for what goes wrong otherwise.
 *
 * justified: `paid`/`total` are compared as numbers, not Decimal. The 1e-9
 * epsilon is what makes that safe: it absorbs the float representation error of
 * a Decimal sum so a payment set that exactly covers the invoice is never
 * judged a cent short and left 'partial'. Money is still Decimal in the
 * database and in the amounts written; this is a comparison, not a stored
 * value, and the behaviour is unchanged from the code it replaces.
 */
export async function applySubscriptionCoverage(
  tx: CoverageTx,
  args: {
    tenantId: string;
    invoiceId: string;
    total: unknown;
    currency: string;
    now: Date;
  },
): Promise<void> {
  const { tenantId, invoiceId, total, currency, now } = args;
  const agg = await tx.subscription_payments.aggregate({
    where: {
      tenant_id: tenantId,
      invoice_id: invoiceId,
      status: 'completed',
      ...paymentCurrencyWhere(currency),
    },
    _sum: { amount: true },
  });
  const paid = Number(agg._sum.amount ?? 0);
  const settled = paid + 1e-9 >= Number(total ?? 0);
  await tx.subscription_invoices.updateMany({
    where: { id: invoiceId, tenant_id: tenantId },
    data: {
      status: settled ? 'paid' : 'partial',
      paid_at: settled ? now : null,
      updated_at: now,
    },
  });
}
