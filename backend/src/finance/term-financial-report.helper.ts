import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { assertScopedUuidPaginationAnchor } from '../common/scoped-pagination-anchor.helper';
import { PrismaService } from '../prisma/prisma.service';
import { explicitCurrencyOrNull } from './currency-default';
import {
  invoiceOrganizationSql,
  invoiceOrganizationWhere,
} from './finance-organization-scope.helper';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import {
  financeRelationIntegrityFailure,
  invoiceRelationPoisonExistsSql,
} from './finance-relation-integrity-preflight.helper';
import { foldLedgerGroups, toReportRow } from './report-currency.helper';
import { adjustInvoiceLedgerGroups } from './invoice-ledger-aggregate.helper';
import {
  invoiceNetAllocationSql,
  projectInvoiceLedgerMoney,
} from './invoice-ledger-projection.helper';
import {
  assertSameReportGeneration,
  decodeReportGenerationCursor,
  toGenerationBoundPage,
} from './report-generation-cursor.helper';

export interface TermReportPageRequest {
  limit?: number;
  after?: string;
}

const limitFor = (value?: number) =>
  Math.min(Math.max(1, Number(value) || 100), 100); // justified: bounded report-row count, never money.

const EMPTY_GENERATION = 'd41d8cd98f00b204e9800998ecf8427e';

const empty = (limit: number) => ({
  totalExpected: '0.00',
  totalCollected: '0.00',
  totalOutstanding: '0.00',
  paidCount: 0,
  pendingCount: 0,
  overdueCount: 0,
  // FR-009: an empty report has no unit of its own; none is invented.
  currency: null,
  mixedCurrency: false,
  collectionRate: '0.0',
  currencyTotals: [],
  invoices: [],
  meta: {
    total: 0,
    limit,
    hasMore: false,
    nextCursor: null,
    generation: EMPTY_GENERATION,
  },
});

export async function loadTermFinancialReport(
  prisma: PrismaService,
  userId: string,
  termId: string,
  actorScope?: ActorOrganizationScope,
  request: TermReportPageRequest = {},
) {
  const limit = limitFor(request.limit);
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!profile?.tenant_id) return empty(limit);
  const tenantId = profile.tenant_id;
  const where = {
    tenant_id: tenantId,
    term_id: termId,
    deleted_at: null,
    status: { in: [...OUTSTANDING_INVOICE_STATUSES, 'paid'] },
    ...invoiceOrganizationWhere(actorScope, tenantId),
  };
  const cursor = decodeReportGenerationCursor(request.after);

  return prisma.$transaction(
    async (tx) => {
      await assertScopedUuidPaginationAnchor(
        cursor,
        (id) =>
          tx.invoices.findFirst({
            where: { ...where, id },
            select: { id: true },
          }),
        'Invalid term report pagination cursor',
      );
      // Fingerprint every value emitted by the detail report, not only its
      // totals. Equal-value payment reallocations preserve all aggregate sums
      // while changing two invoice lines; binding this digest into the opaque
      // next cursor makes the following request reject that mixed generation.
      const generationRows = await tx.$queryRaw<
        Array<{ generation: string; poisoned_relation: boolean }>
      >(
        Prisma.sql`
          SELECT md5(COALESCE(string_agg(
            jsonb_build_array(
              i.id, i.invoice_number, i.total_amount::text,
              COALESCE(i.amount_paid, 0)::text, i.currency, i.status,
              (${invoiceNetAllocationSql(Prisma.sql`i`)})::text,
              i.student_id, i.due_date::text, i.created_at::text,
              i.updated_at::text, s.first_name, s.last_name,
              s.admission_number
            )::text,
            E'\n' ORDER BY i.created_at DESC, i.id DESC
          ), '')) AS generation,
          ${invoiceRelationPoisonExistsSql(
            tenantId,
            Prisma.sql`
              AND integrity_base_invoice.term_id = ${termId}::uuid
              AND integrity_base_invoice.status IN (${Prisma.join([
                ...OUTSTANDING_INVOICE_STATUSES,
                'paid',
              ])})
            `,
            actorScope,
          )} AS poisoned_relation
          FROM invoices i
          LEFT JOIN students s
            ON s.id = i.student_id AND s.tenant_id = i.tenant_id
          WHERE i.tenant_id = ${tenantId}::uuid
            AND i.term_id = ${termId}::uuid
            AND i.deleted_at IS NULL
            AND i.status IN (${Prisma.join([
              ...OUTSTANDING_INVOICE_STATUSES,
              'paid',
            ])})
            ${invoiceOrganizationSql(actorScope, tenantId)}
        `,
      );
      if (generationRows[0]?.poisoned_relation) {
        financeRelationIntegrityFailure('Term financial report');
      }
      const generation = generationRows[0]?.generation ?? EMPTY_GENERATION;
      assertSameReportGeneration(cursor, generation);

      const [rows, total, groups, tenant] = await Promise.all([
        tx.invoices.findMany({
          where,
          select: {
            id: true,
            invoice_number: true,
            total_amount: true,
            amount_paid: true,
            currency: true,
            status: true,
            student_id: true,
            due_date: true,
            created_at: true,
            students: {
              select: {
                first_name: true,
                last_name: true,
                admission_number: true,
              },
            },
          },
          take: limit + 1,
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          ...(cursor ? { cursor: { id: cursor.id }, skip: 0 } : {}),
        }),
        tx.invoices.count({ where }),
        tx.invoices.groupBy({
          by: ['status', 'currency'],
          where,
          _sum: { total_amount: true, amount_paid: true },
          _count: { _all: true },
        }),
        tx.tenants.findUnique({
          where: { id: tenantId },
          select: { currency: true },
        }),
      ]);
      const fold = foldLedgerGroups(
        await adjustInvoiceLedgerGroups(
          tx,
          tenantId,
          groups,
          Prisma.sql`AND i.term_id = ${termId}::uuid AND i.status IN (${Prisma.join([...OUTSTANDING_INVOICE_STATUSES, 'paid'])})`,
          actorScope,
        ),
        explicitCurrencyOrNull(tenant?.currency),
      );
      const page = toGenerationBoundPage(
        await projectInvoiceLedgerMoney(tx, tenantId, rows, actorScope),
        limit,
        total,
        generation,
      );
      return {
        totalExpected: fold.totalExpected,
        totalCollected: fold.totalCollected,
        totalOutstanding: fold.totalOutstanding,
        paidCount: fold.paidCount,
        pendingCount: fold.pendingCount,
        overdueCount: fold.overdueCount,
        currency: fold.currency,
        mixedCurrency: fold.mixedCurrency,
        collectionRate: fold.collectionRate,
        currencyTotals: fold.currencyTotals,
        invoices: page.data.map(toReportRow),
        meta: page.meta,
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout: 10_000,
    },
  );
}
