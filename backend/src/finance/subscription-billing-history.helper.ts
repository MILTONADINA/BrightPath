import { Prisma } from '@prisma/client';
import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { explicitCurrencyOrNull } from './currency-default';
import { SUBSCRIPTION_INVOICES_UNAPPLIED_OMIT } from '../common/pending-schema.helper';
import {
  fixedMoneyFromMinorUnits,
  minorUnitsFromMoney,
} from './exact-decimal.helper';

const PAGE_SIZE = 250;
const cents = (value: unknown): bigint => {
  const exact = minorUnitsFromMoney(value ?? 0);
  if (exact === null) {
    throw new ConflictException(
      'Subscription billing history contains malformed money',
    );
  }
  return exact;
};

type TotalGroup = {
  currency: string | null;
  _sum: { amount?: unknown; total_amount?: unknown };
};

/**
 * Load the recent platform-billing events with an accurate running balance.
 *
 * The display rows stay bounded, but their balances start from DB-side totals
 * across the FULL ledger. Summing the old `take:250` arrays made every balance
 * wrong once a tenant had older rows, while fetching oldest-first hid all recent
 * activity. Balances are independent per currency: KES 1,000 minus USD 5 is not
 * a meaningful KES 995.
 */
export async function loadSubscriptionBillingHistory(
  prisma: PrismaService,
  tenantId: string,
) {
  return prisma.$transaction(
    async (tx) => {
      const [invoices, payments, invoiceTotals, paymentTotals] =
        await Promise.all([
          tx.subscription_invoices.findMany({
            where: { tenant_id: tenantId },
            take: PAGE_SIZE,
            orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
            omit: SUBSCRIPTION_INVOICES_UNAPPLIED_OMIT,
          }),
          tx.subscription_payments.findMany({
            // Pending/failed gateway attempts are not settled money and must neither
            // appear as payments nor reduce the balance shown to the tenant.
            where: { tenant_id: tenantId, status: 'completed' },
            take: PAGE_SIZE,
            orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          }),
          tx.subscription_invoices.groupBy({
            by: ['currency'],
            where: { tenant_id: tenantId },
            _sum: { total_amount: true },
          }),
          tx.subscription_payments.groupBy({
            by: ['currency'],
            where: { tenant_id: tenantId, status: 'completed' },
            _sum: { amount: true },
          }),
        ]);

      // FR-009: running balances are per explicit currency; the unresolved
      // (null) unit keeps its own balance and is never folded into USD.
      const balances = new Map<string | null, bigint>();
      for (const group of invoiceTotals as TotalGroup[]) {
        const currency = explicitCurrencyOrNull(group.currency);
        balances.set(
          currency,
          (balances.get(currency) ?? 0n) + cents(group._sum.total_amount),
        );
      }
      for (const group of paymentTotals as TotalGroup[]) {
        const currency = explicitCurrencyOrNull(group.currency);
        balances.set(
          currency,
          (balances.get(currency) ?? 0n) - cents(group._sum.amount),
        );
      }

      const items = [
        ...invoices.map((invoice) => ({
          id: invoice.id,
          tenant_id: invoice.tenant_id,
          type: 'invoice' as const,
          description: `Invoice ${invoice.invoice_number}`,
          signedCents: cents(invoice.total_amount),
          currency: explicitCurrencyOrNull(invoice.currency),
          created_at: invoice.created_at,
        })),
        ...payments.map((payment) => ({
          id: payment.id,
          tenant_id: payment.tenant_id,
          type: 'payment' as const,
          description: `Payment ${payment.payment_reference ?? ''}`.trim(),
          signedCents: -cents(payment.amount),
          currency: explicitCurrencyOrNull(payment.currency),
          created_at: payment.created_at,
        })),
      ]
        .sort((a, b) => {
          const byTime =
            (b.created_at?.getTime() ?? 0) - (a.created_at?.getTime() ?? 0);
          return byTime || b.id.localeCompare(a.id);
        })
        .slice(0, PAGE_SIZE);

      return items.map(({ signedCents, ...item }) => {
        const balanceAfter = balances.get(item.currency) ?? 0n;
        // Walk newest → oldest and undo this event. Integer cents avoid a visible
        // 59.999999999 balance after long sequences of fractional charges.
        balances.set(item.currency, balanceAfter - signedCents);
        return {
          ...item,
          amount: fixedMoneyFromMinorUnits(
            signedCents < 0n ? -signedCents : signedCents,
          ),
          balance_after: fixedMoneyFromMinorUnits(balanceAfter),
        };
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );
}
