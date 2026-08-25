import { Prisma } from '@prisma/client';
import { decimalFromUnknown } from './exact-decimal.helper';
import { PrismaService } from '../prisma/prisma.service';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  invoiceOrganizationWhere,
  paymentOrganizationWhere,
} from './finance-organization-scope.helper';

// Voided and not-yet-obligation invoices do not contribute to the balance.
const NON_OWING_STATUSES = ['cancelled', 'refunded', 'draft'];
const STATEMENT_INTERNAL_BATCH_SIZE = 500;
const STATEMENT_TRANSACTION_TIMEOUT_MS = 30_000;

export async function getStudentStatementSnapshot(
  prisma: PrismaService,
  tenantId: string | null,
  studentId: string,
  limit: number,
  actorScope?: ActorOrganizationScope,
) {
  const safeLimit = Math.min(Math.max(1, Number(limit) || 100), 100);
  const empty = {
    invoices: [] as unknown[],
    payments: [] as unknown[],
    summary: {
      totalInvoiced: '0.00',
      totalPaid: '0.00',
      totalOutstanding: '0.00',
      currencies: [] as string[],
      byCurrency: [] as StatementCurrencyTotal[],
    },
  };
  if (!tenantId) {
    return {
      data: empty,
      meta: {
        total: 0,
        limit: safeLimit,
        hasMore: false,
        nextCursor: null,
      },
    };
  }

  const invoiceWhere: Prisma.invoicesWhereInput = {
    tenant_id: tenantId,
    student_id: studentId,
    deleted_at: null,
    ...invoiceOrganizationWhere(actorScope),
  };
  const paymentWhere: Prisma.paymentsWhereInput = {
    tenant_id: tenantId,
    student_id: studentId,
    deleted_at: null,
    ...paymentOrganizationWhere(actorScope),
  };
  const owingWhere = {
    ...invoiceWhere,
    status: { notIn: NON_OWING_STATUSES },
  };
  return prisma.$transaction(
    async (tx) => {
      const [invoices, payments, ledgerAgg, currencyGroups] = await Promise.all(
        [
          loadAllRows(STATEMENT_INTERNAL_BATCH_SIZE, (after) =>
            tx.invoices.findMany({
              where: invoiceWhere,
              take: STATEMENT_INTERNAL_BATCH_SIZE,
              orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
              ...(after ? { cursor: { id: after }, skip: 1 } : {}),
            }),
          ),
          loadAllRows(STATEMENT_INTERNAL_BATCH_SIZE, (after) =>
            tx.payments.findMany({
              where: paymentWhere,
              take: STATEMENT_INTERNAL_BATCH_SIZE,
              orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
              ...(after ? { cursor: { id: after }, skip: 1 } : {}),
            }),
          ),
          tx.invoices.aggregate({
            where: owingWhere,
            _sum: { total_amount: true, amount_paid: true },
          }),
          // invoices.currency is VARCHAR(3) DEFAULT 'KES' PER ROW, and the
          // aggregate above has no currency predicate — it adds KES 300,000 to
          // USD 10,000 and returns a bare number. Every consumer then stamped its
          // own default denomination on that sum ("KSh 310,000"). The distinct
          // currency set travels with the totals so a client can say "Mixed
          // currencies" instead of inventing one, exactly as ChildFees already
          // does from the invoice rows.
          tx.invoices.groupBy({
            by: ['currency'],
            where: owingWhere,
            _sum: { total_amount: true, amount_paid: true },
          }),
        ],
      );
      const totalInvoiced = exactDecimal(ledgerAgg._sum.total_amount);
      const totalPaid = exactDecimal(ledgerAgg._sum.amount_paid);
      const byCurrency = summariseByCurrency(currencyGroups);
      return {
        data: {
          invoices,
          payments,
          summary: {
            totalInvoiced: totalInvoiced.toFixed(2),
            totalPaid: totalPaid.toFixed(2),
            totalOutstanding: totalInvoiced.minus(totalPaid).toFixed(2),
            currencies: byCurrency.map((c) => c.currency),
            byCurrency,
          },
        },
        meta: {
          total: Math.max(invoices.length, payments.length),
          limit: safeLimit,
          hasMore: false,
          nextCursor: null,
        },
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      // The complete row sets and ledger aggregate must share one snapshot.
      // Allow that bounded, internally batched read to outlive Prisma's 5s
      // default without letting a client-selected page size amplify round trips.
      timeout: STATEMENT_TRANSACTION_TIMEOUT_MS,
    },
  );
}

export interface StatementCurrencyTotal {
  currency: string;
  totalInvoiced: string;
  totalPaid: string;
  totalOutstanding: string;
}

/**
 * Normalise the per-currency groups into one row per ISO code.
 *
 * A stored NULL is a LEGACY KES row (the column has DEFAULT 'KES' and predates
 * being populated), so it folds into KES rather than becoming a separate
 * currency — otherwise an old tenant would read as "mixed" against itself.
 * Sorted so the wire order is stable for callers and snapshots.
 */
function summariseByCurrency(
  groups: {
    currency: string | null;
    _sum: { total_amount: unknown; amount_paid: unknown };
  }[],
): StatementCurrencyTotal[] {
  const totals = new Map<
    string,
    { invoiced: Prisma.Decimal; paid: Prisma.Decimal }
  >();
  for (const group of groups) {
    const code = (group.currency ?? 'KES').trim().toUpperCase() || 'KES';
    const entry = totals.get(code) ?? {
      invoiced: new Prisma.Decimal(0),
      paid: new Prisma.Decimal(0),
    };
    entry.invoiced = entry.invoiced.plus(exactDecimal(group._sum.total_amount));
    entry.paid = entry.paid.plus(exactDecimal(group._sum.amount_paid));
    totals.set(code, entry);
  }
  return [...totals]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, v]) => ({
      currency,
      totalInvoiced: v.invoiced.toFixed(2),
      totalPaid: v.paid.toFixed(2),
      totalOutstanding: v.invoiced.minus(v.paid).toFixed(2),
    }));
}

function exactDecimal(value: unknown): Prisma.Decimal {
  return decimalFromUnknown(value);
}

async function loadAllRows<T extends { id: string }>(
  limit: number,
  fetchPage: (after?: string) => Promise<T[]>,
): Promise<T[]> {
  const rows: T[] = [];
  let after: string | undefined;
  for (;;) {
    const page = await fetchPage(after);
    // INV-TRUTH-006 / INV-VERIFY-013: internal page size did not bound the two
    // complete statement arrays retained until the transaction returns.
    assertMaterializationWithinLimit(
      rows.length,
      page.length,
      'student statement rows',
    );
    rows.push(...page);
    if (page.length < limit) return rows;
    after = page[page.length - 1].id;
  }
}
