import { Prisma } from '@prisma/client';
import {
  statementCohortId,
  statementSourceVersion,
} from './finance-statement-digest.helper';
import { decimalFromUnknown } from './exact-decimal.helper';
import { PrismaService } from '../prisma/prisma.service';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  invoiceOrganizationWhere,
  paymentOrganizationWhere,
} from './finance-organization-scope.helper';
import { assertPaymentInvoiceRelationIdentity } from './payment-invoice-relation-identity.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { assertFinanceCohortRelationIntegrity } from './finance-relation-integrity-preflight.helper';
import { requireExplicitCurrency } from './currency-default';
import { projectInvoiceLedgerMoney } from './invoice-ledger-projection.helper';

// Voided and not-yet-obligation invoices do not contribute to the balance.
const NON_OWING_STATUSES = ['cancelled', 'refunded', 'draft'];
const STATEMENT_INTERNAL_BATCH_SIZE = 500;
const STATEMENT_TRANSACTION_TIMEOUT_MS = 30_000;

export interface StatementSnapshotOptions {
  /** Internal read batch size. Paging must never change totals (FR-034). */
  internalBatchSize?: number;
}

export async function getStudentStatementSnapshot(
  prisma: PrismaService,
  tenantId: string | null,
  studentId: string,
  actorScope?: ActorOrganizationScope,
  options: StatementSnapshotOptions = {},
) {
  const batchSize = options.internalBatchSize ?? STATEMENT_INTERNAL_BATCH_SIZE;
  const empty = {
    invoices: [] as unknown[],
    payments: [] as unknown[],
    summary: {
      ...singleCurrencyTotals([]),
      currencies: [] as string[],
      byCurrency: [] as StatementCurrencyTotal[],
    },
  };
  if (!tenantId) {
    return {
      data: empty,
      meta: {
        invoiceCount: 0,
        paymentCount: 0,
        complete: true as const,
        ...statementDisclosure({
          tenantId: null,
          studentId,
          actorScope,
          currencies: [],
          invoices: [],
          payments: [],
        }),
      },
    };
  }

  const invoiceWhere: Prisma.invoicesWhereInput = {
    tenant_id: tenantId,
    student_id: studentId,
    deleted_at: null,
    ...invoiceOrganizationWhere(actorScope, tenantId),
  };
  const paymentWhere: Prisma.paymentsWhereInput = {
    tenant_id: tenantId,
    student_id: studentId,
    deleted_at: null,
    ...paymentOrganizationWhere(actorScope, tenantId),
  };
  const owingWhere = {
    ...invoiceWhere,
    status: { notIn: NON_OWING_STATUSES },
  };
  return prisma.$transaction(
    async (tx) => {
      await assertFinanceCohortRelationIntegrity(tx, {
        tenantId,
        context: 'Student statement',
        actorScope,
        invoiceFilter: Prisma.sql`AND integrity_base_invoice.student_id = ${studentId}::uuid`,
        paymentFilter: Prisma.sql`AND integrity_base_payment.student_id = ${studentId}::uuid`,
      });
      const [invoices, payments, currencyGroups] = await Promise.all([
        loadAllRows(batchSize, (after) =>
          tx.invoices.findMany({
            where: invoiceWhere,
            take: batchSize,
            orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
            ...(after ? { cursor: { id: after }, skip: 1 } : {}),
            select: {
              id: true,
              tenant_id: true,
              student_id: true,
              invoice_number: true,
              term_id: true,
              total_amount: true,
              amount_paid: true,
              currency: true,
              status: true,
              due_date: true,
              terms: { select: { id: true, name: true } },
            },
          }),
        ),
        loadAllRows(batchSize, (after) =>
          tx.payments.findMany({
            where: paymentWhere,
            take: batchSize,
            orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
            ...(after ? { cursor: { id: after }, skip: 1 } : {}),
            select: {
              id: true,
              tenant_id: true,
              student_id: true,
              invoice_id: true,
              amount: true,
              currency: true,
              payment_method: true,
              payment_reference: true,
              payment_date: true,
              status: true,
              invoices: {
                select: {
                  id: true,
                  invoice_number: true,
                  student_id: true,
                  currency: true,
                },
              },
            },
          }),
        ),
        // invoices.currency is VARCHAR(3) DEFAULT 'KES' PER ROW. An unscoped
        // aggregate would add KES 300,000 to USD 10,000 (FR-033), so totals
        // are only ever summed inside one currency group. The distinct
        // currency set travels with the totals so a client can say "Mixed
        // currencies" instead of inventing one, exactly as ChildFees already
        // does from the invoice rows.
        tx.invoices.groupBy({
          by: ['currency'],
          where: owingWhere,
          _sum: { total_amount: true, amount_paid: true },
        }),
      ]);
      // FR-033: totals are per currency. No cross-currency sum exists anywhere
      // in this read; a scalar total is derived only from a single group.
      const projected = await projectInvoiceLedgerMoney(
        tx,
        tenantId,
        invoices,
        actorScope,
      );
      const ledgerDeltas = new Map<string, Prisma.Decimal>();
      for (const [index, invoice] of projected.entries()) {
        if (NON_OWING_STATUSES.includes(invoice.status)) continue;
        const currency = statementCurrency(
          invoice.currency,
          `Invoice ${invoice.id}`,
        );
        const delta = exactDecimal(invoice.amount_paid).minus(
          exactDecimal(invoices[index].amount_paid),
        );
        ledgerDeltas.set(
          currency,
          (ledgerDeltas.get(currency) ?? new Prisma.Decimal(0)).plus(delta),
        );
      }
      const byCurrency = summariseByCurrency(currencyGroups, ledgerDeltas);
      const invoiceRows = projected.map((invoice) => ({
        ...invoice,
        currency: statementCurrency(invoice.currency, `Invoice ${invoice.id}`),
        total_amount: definedExactMoney(invoice.total_amount),
        amount_paid: definedExactMoney(invoice.amount_paid),
      }));
      const paymentRows = payments.map((payment) => {
        assertPaymentInvoiceRelationIdentity(payment);
        const { invoices: linkedInvoice, ...paymentFields } = payment;
        const currency = statementCurrency(
          payment.currency ?? linkedInvoice?.currency,
          `Payment ${payment.id}`,
        );
        return {
          ...paymentFields,
          amount: definedExactMoney(payment.amount),
          currency,
          invoices: linkedInvoice
            ? {
                id: linkedInvoice.id,
                invoice_number: linkedInvoice.invoice_number,
              }
            : null,
        };
      });
      return {
        data: {
          invoices: invoiceRows,
          payments: paymentRows,
          summary: {
            ...singleCurrencyTotals(byCurrency),
            currencies: byCurrency.map((c) => c.currency),
            byCurrency,
          },
        },
        meta: {
          invoiceCount: invoices.length,
          paymentCount: payments.length,
          complete: true as const,
          ...statementDisclosure({
            tenantId,
            studentId,
            actorScope,
            currencies: byCurrency.map((c) => c.currency),
            invoices: invoiceRows,
            payments: paymentRows,
          }),
        },
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      // The complete row sets and owing-status groups must share one snapshot.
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

interface StatementDisclosureRow {
  id: string;
  status: string;
  [key: string]: unknown;
}

/**
 * Explicit disclosure of what the statement covers (BP-STATEMENT-VIEW-001 /
 * FR-033): the complete cohort is loaded without a page cap or estimate, the
 * authorization scope is named, and `sourceVersion` is a content digest of the
 * exact rows read, so two reads that report the same digest saw the same
 * cohort and any change to a row is visible as a new version.
 */
function statementDisclosure(input: {
  tenantId: string | null;
  studentId: string;
  actorScope: ActorOrganizationScope | undefined;
  currencies: string[];
  invoices: StatementDisclosureRow[];
  payments: StatementDisclosureRow[];
}) {
  const scope: 'school' | 'tenant' =
    input.actorScope && !input.actorScope.tenantWide ? 'school' : 'tenant';
  const asOf = new Date().toISOString();
  return {
    generatedAt: asOf,
    // FR-033: the as-of instant and the identity of the complete cohort. A
    // paginated view and an export that name the same cohortId and
    // sourceVersion were cut from the same rows and must agree by currency.
    asOf,
    cohortId: statementCohortId({
      tenantId: input.tenantId,
      studentId: input.studentId,
      authorization: {
        scope,
        organizationIds:
          scope === 'school'
            ? [...(input.actorScope?.organizationIds ?? [])]
            : [],
      },
      invoiceIds: input.invoices.map((row) => row.id),
      paymentIds: input.payments.map((row) => row.id),
    }),
    sourceVersion: statementSourceVersion(input.invoices, input.payments),
    currencies: input.currencies,
    coverage: { capped: false as const, estimated: false as const },
    authorization: { scope },
  };
}

/**
 * FR-033: a scalar total is only meaningful in exactly one currency. With zero
 * or several currencies every scalar is null and the per-currency rows in
 * `byCurrency` are the only totals.
 */
function singleCurrencyTotals(byCurrency: StatementCurrencyTotal[]): {
  totalInvoiced: string | null;
  totalPaid: string | null;
  totalOutstanding: string | null;
} {
  const only = byCurrency.length === 1 ? byCurrency[0] : null;
  return {
    totalInvoiced: only?.totalInvoiced ?? null,
    totalPaid: only?.totalPaid ?? null,
    totalOutstanding: only?.totalOutstanding ?? null,
  };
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
  ledgerDeltas: ReadonlyMap<string, Prisma.Decimal>,
): StatementCurrencyTotal[] {
  const totals = new Map<
    string,
    { invoiced: Prisma.Decimal; paid: Prisma.Decimal }
  >();
  for (const group of groups) {
    const code = statementCurrency(
      group.currency,
      'Statement currency aggregate',
    );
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
    .map(([currency, v]) => {
      const paid = v.paid.plus(ledgerDeltas.get(currency) ?? 0);
      const outstanding = exactOutstanding(
        v.invoiced,
        paid,
        `Statement ${currency} aggregate`,
      );
      return {
        currency,
        totalInvoiced: v.invoiced.toFixed(2),
        totalPaid: paid.toFixed(2),
        totalOutstanding: outstanding.toFixed(2),
      };
    });
}

/**
 * The owing invoice rows of each currency must sum, inside that currency only,
 * to exactly the aggregate totals (FR-033). Rows whose status does not owe are
 * shown but never counted, matching the aggregate's filter.
 */
export function assertRowsMatchCurrencyTotals(
  invoiceRows: readonly {
    currency: string;
    status: string;
    total_amount: string | null | undefined;
    amount_paid: string | null | undefined;
  }[],
  byCurrency: readonly StatementCurrencyTotal[],
): void {
  const fromRows = new Map<
    string,
    { invoiced: Prisma.Decimal; paid: Prisma.Decimal }
  >();
  for (const row of invoiceRows) {
    if (NON_OWING_STATUSES.includes(row.status)) continue;
    const entry = fromRows.get(row.currency) ?? {
      invoiced: new Prisma.Decimal(0),
      paid: new Prisma.Decimal(0),
    };
    entry.invoiced = entry.invoiced.plus(exactDecimal(row.total_amount ?? 0));
    entry.paid = entry.paid.plus(exactDecimal(row.amount_paid ?? 0));
    fromRows.set(row.currency, entry);
  }
  const groups = new Map(byCurrency.map((g) => [g.currency, g]));
  const agree =
    fromRows.size === groups.size &&
    [...fromRows].every(([currency, v]) => {
      const group = groups.get(currency);
      return (
        !!group &&
        v.invoiced.toFixed(2) === group.totalInvoiced &&
        v.paid.toFixed(2) === group.totalPaid
      );
    });
  if (!agree) {
    throw new DomainException(
      ErrorCode.INTERNAL_ERROR,
      'Statement rows and per-currency totals did not read the same cohort',
    );
  }
}

/** Every statement money row leaves the backend with one canonical unit. */
function statementCurrency(
  value: string | null | undefined,
  context: string,
): string {
  // FR-009: a statement row with no recorded unit is refused (422), never KES.
  return requireExplicitCurrency(value, context);
}

function exactOutstanding(
  invoiced: Prisma.Decimal,
  paid: Prisma.Decimal,
  context: string,
): Prisma.Decimal {
  if (paid.greaterThan(invoiced)) {
    throw new DomainException(
      ErrorCode.INTERNAL_ERROR,
      `${context} paid amount exceeds invoiced amount`,
    );
  }
  return invoiced.minus(paid);
}

function exactDecimal(value: unknown): Prisma.Decimal {
  return decimalFromUnknown(value);
}

function definedExactMoney(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  return value === null ? null : exactDecimal(value).toFixed(2);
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
