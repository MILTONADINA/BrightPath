import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { readCompleteSet } from '../common/complete-read.helper';
import { explicitCurrencyOrNull } from './currency-default';
import { SUBSCRIPTION_INVOICES_UNAPPLIED_OMIT } from '../common/pending-schema.helper';

const TERMINAL_STATUSES = ['paid', 'cancelled', 'void', 'refunded'];
const UPCOMING_PAGE_SIZE = 200;
const UPCOMING_COMPLETE_CEILING = 5_000;

function decimal(value: unknown): Prisma.Decimal {
  if (value instanceof Prisma.Decimal) return value;
  if (typeof value === 'string' || typeof value === 'number') {
    return new Prisma.Decimal(value);
  }
  return new Prisma.Decimal(0);
}

const balanceKey = (invoiceId: string, currency: string): string =>
  `${invoiceId}:${currency}`;

export async function loadUpcomingSubscriptionObligations(
  prisma: PrismaService,
  tenantId: string,
  from: Date,
  until: Date,
) {
  return prisma.$transaction(
    async (tx) => {
      const invoices = await readCompleteSet(
        'upcoming subscription invoices',
        (take, cursorId) =>
          tx.subscription_invoices.findMany({
            where: {
              tenant_id: tenantId,
              status: { notIn: TERMINAL_STATUSES },
              due_date: { gte: from, lte: until },
            },
            take,
            ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
            orderBy: [{ due_date: 'asc' }, { id: 'asc' }],
            omit: SUBSCRIPTION_INVOICES_UNAPPLIED_OMIT,
          }),
        { pageSize: UPCOMING_PAGE_SIZE, ceiling: UPCOMING_COMPLETE_CEILING },
      );
      if (invoices.length === 0) return [];

      const groups = await tx.subscription_payments.groupBy({
        by: ['invoice_id', 'currency'],
        where: {
          tenant_id: tenantId,
          invoice_id: { in: invoices.map((invoice) => invoice.id) },
          status: 'completed',
        },
        _sum: { amount: true },
      });
      const paidByInvoice = new Map<string, Prisma.Decimal>();
      for (const group of groups) {
        // FR-009: a payment with no recorded unit covers no invoice balance.
        const currency = explicitCurrencyOrNull(group.currency);
        if (!group.invoice_id || !currency) continue;
        const key = balanceKey(group.invoice_id, currency);
        paidByInvoice.set(
          key,
          (paidByInvoice.get(key) ?? new Prisma.Decimal(0)).add(
            decimal(group._sum.amount),
          ),
        );
      }

      return invoices.map((invoice) => {
        const currency = explicitCurrencyOrNull(invoice.currency);
        const paid =
          (currency && paidByInvoice.get(balanceKey(invoice.id, currency))) ||
          new Prisma.Decimal(0);
        return {
          invoice,
          outstanding: Prisma.Decimal.max(
            decimal(invoice.total_amount).sub(paid),
            new Prisma.Decimal(0),
          ),
        };
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );
}
