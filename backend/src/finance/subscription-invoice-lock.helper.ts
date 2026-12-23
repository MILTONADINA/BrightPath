import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  explicitCurrencyOrNull,
  requireExplicitCurrency,
} from './currency-default';
import {
  fixedMoneyFromMinorUnits,
  minorUnitsFromMoney,
} from './exact-decimal.helper';

const decimal = (
  value: unknown,
  label: string,
  nullAsZero = false,
): Prisma.Decimal => {
  const minor = minorUnitsFromMoney(
    nullAsZero && (value === null || value === undefined) ? 0 : value,
  );
  if (minor === null) {
    throw new ConflictException(
      `Subscription invoice ${label} contains malformed money`,
    );
  }
  return new Prisma.Decimal(fixedMoneyFromMinorUnits(minor));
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

export const PAYABLE_SUBSCRIPTION_STATUSES = new Set([
  'pending',
  'overdue',
  'partial',
]);

export function assertPayableSubscriptionInvoiceStatus(
  status: string | null | undefined,
): void {
  const normalized = (status ?? 'draft').toLowerCase();
  if (!PAYABLE_SUBSCRIPTION_STATUSES.has(normalized)) {
    throw new ConflictException(
      `A ${normalized} subscription invoice cannot receive a payment`,
    );
  }
}

export async function assertSubscriptionCancellationHasNoPayments(
  tx: CoverageTx,
  tenantId: string,
  invoiceId: string,
): Promise<void> {
  const paid = await tx.subscription_payments.aggregate({
    where: { tenant_id: tenantId, invoice_id: invoiceId, status: 'completed' },
    _sum: { amount: true },
  });
  if (decimal(paid._sum.amount, 'payment aggregate', true).greaterThan(0)) {
    throw new ConflictException(
      'A subscription invoice with completed payments cannot be cancelled; reverse the payments first',
    );
  }
}

/** FR-009: exact unit only; a NULL payment currency matches no invoice. */
function paymentCurrencyWhere(currency: string) {
  return { currency };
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
  // FR-009: the invoice's own unit, or a 422 refusal — never USD by default.
  const currency = requireExplicitCurrency(
    args.currency,
    'subscription invoice',
  );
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
    const groupCurrency =
      explicitCurrencyOrNull(group.currency) ?? 'an unrecorded-currency';
    if (groupCurrency !== currency) {
      throw new BadRequestException(
        `Existing ${groupCurrency} payment cannot settle a ${currency} subscription invoice`,
      );
    }
    paid = paid.add(decimal(group._sum.amount, 'payment aggregate'));
  }
  const total = decimal(args.total, 'total');
  const amount = decimal(args.amount, 'payment amount');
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
 * Keep both sides as Decimal. An epsilon-based Number comparison can mark a
 * still-owing sub-cent legacy value paid and loses exactness for large numeric
 * rows before the authoritative status decision.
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
  const paid = decimal(agg._sum.amount, 'payment aggregate', true);
  const settled = paid.greaterThanOrEqualTo(decimal(total, 'total'));
  await tx.subscription_invoices.updateMany({
    where: { id: invoiceId, tenant_id: tenantId },
    data: {
      status: settled ? 'paid' : 'partial',
      paid_at: settled ? now : null,
      updated_at: now,
    },
  });
}
