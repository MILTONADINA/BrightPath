import { InternalServerErrorException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DEFAULT_CURRENCY } from './currency-default';

/**
 * BP-FINANCE-BALANCE-INVARIANT-001: the stored `invoices.balance` column is kept
 * (it is read by reminders, exports and SQL reports) but must never drift from
 * the facts it summarises. The derived balance, in the invoice currency only
 * (FR-033), is:
 *
 *   total_amount (issued amount)
 *   - applied corrections   (invoice_corrections, status 'applied')
 *   - amount_paid           (applied payments, net of applied reversals: a
 *                            reversal decrements amount_paid in the same tx)
 *
 * Every write path that changes `balance` or `amount_paid` calls
 * {@link assertInvoiceBalanceInvariant} inside its own transaction, so a
 * mismatch rolls the whole write back with a coded 500.
 */
export const INVOICE_BALANCE_INVARIANT = 'INVOICE_BALANCE_INVARIANT';

export type InvoiceBalanceTx = Prisma.TransactionClient;

export interface InvoiceBalanceFacts {
  total_amount: Prisma.Decimal.Value;
  amount_paid: Prisma.Decimal.Value | null;
  applied_corrections: Prisma.Decimal.Value;
}

/** Exact Decimal derivation. Never JS number arithmetic (money as @db.Decimal). */
export function deriveInvoiceBalanceFromFacts(
  facts: InvoiceBalanceFacts,
): Prisma.Decimal {
  return new Prisma.Decimal(facts.total_amount)
    .minus(facts.applied_corrections)
    .minus(facts.amount_paid ?? 0);
}

/**
 * Sum of applied corrections in the given currency (null currency means the
 * platform default, matching the invoices.currency column default).
 */
export async function sumAppliedCorrections(
  tx: InvoiceBalanceTx,
  tenantId: string,
  invoiceId: string,
  currency: string | null | undefined,
): Promise<Prisma.Decimal> {
  const sum = await tx.invoice_corrections.aggregate({
    where: {
      tenant_id: tenantId,
      invoice_id: invoiceId,
      status: 'applied',
      currency: currency ?? DEFAULT_CURRENCY,
    },
    _sum: { amount: true },
  });
  return new Prisma.Decimal(sum._sum.amount ?? 0);
}

/**
 * Asserts stored == derived for one invoice, inside the caller's transaction.
 * Throws a coded 500 (rolls the transaction back). The message carries no
 * identifiers or amounts.
 */
export async function assertInvoiceBalanceInvariant(
  tx: InvoiceBalanceTx,
  tenantId: string,
  invoiceId: string,
): Promise<void> {
  const invoice = await tx.invoices.findFirst({
    where: { id: invoiceId, tenant_id: tenantId },
    select: {
      total_amount: true,
      amount_paid: true,
      balance: true,
      currency: true,
    },
  });
  if (!invoice) throw invariantFailure();
  const applied = await sumAppliedCorrections(
    tx,
    tenantId,
    invoiceId,
    invoice.currency,
  );
  const derived = deriveInvoiceBalanceFromFacts({
    total_amount: invoice.total_amount,
    amount_paid: invoice.amount_paid,
    applied_corrections: applied,
  });
  if (
    invoice.balance === null ||
    invoice.balance === undefined ||
    !new Prisma.Decimal(invoice.balance).equals(derived)
  ) {
    throw invariantFailure();
  }
}

function invariantFailure(): InternalServerErrorException {
  return new InternalServerErrorException({
    code: INVOICE_BALANCE_INVARIANT,
    message:
      'Invoice balance does not match its ledger facts; the change was rolled back',
  });
}

/**
 * Correlated SQL for the applied corrections of one invoice row, for raw
 * `UPDATE public.invoices` statements that compute `balance` in SQL. `alias`
 * is a fixed identifier from our own call sites, never user input.
 */
export function appliedCorrectionsSql(alias: string): Prisma.Sql {
  return Prisma.sql`COALESCE((
    SELECT SUM(correction.amount)
    FROM public.invoice_corrections AS correction
    WHERE correction.invoice_id = ${Prisma.raw(alias)}.id
      AND correction.tenant_id = ${Prisma.raw(alias)}.tenant_id
      AND correction.status = 'applied'
      AND correction.currency = COALESCE(${Prisma.raw(alias)}.currency, ${DEFAULT_CURRENCY})
  ), 0)`;
}
