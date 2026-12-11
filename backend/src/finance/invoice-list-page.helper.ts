import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { assertScopedUuidPaginationAnchor } from '../common/scoped-pagination-anchor.helper';
import { PrismaService } from '../prisma/prisma.service';
import { invoiceCalendarDateRange } from './invoice-date-range.helper';
import { invoiceListGeneration } from './invoice-list-generation.helper';
import {
  buildInvoiceListWhere,
  type InvoiceListFilters,
} from './invoice-list-where.helper';
import {
  assertSameReportGeneration,
  decodeReportGenerationCursor,
  toGenerationBoundPage,
} from './report-generation-cursor.helper';
import { assertInvoiceListRelationIdentity } from './invoice-list-relation-identity.helper';
import { projectInvoiceLedgerMoney } from './invoice-ledger-projection.helper';
import { readLedgerInvoiceListPage } from './invoice-ledger-list-page.helper';

const EMPTY_INVOICE_GENERATION = '0'.repeat(32);

export async function findInvoiceListPage(
  prisma: PrismaService,
  userId: string,
  filters: InvoiceListFilters,
  pagination?: { limit: number; after?: string },
  actorScope?: ActorOrganizationScope,
) {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  const limit = Math.min(Math.max(1, Number(pagination?.limit) || 100), 100); // justified: bounded pagination count, not money.
  if (!profile?.tenant_id) {
    return {
      data: [],
      meta: {
        total: 0,
        limit,
        hasMore: false,
        nextCursor: null,
        generation: EMPTY_INVOICE_GENERATION,
      },
    };
  }

  const tenantId = profile.tenant_id;
  const where = buildInvoiceListWhere(
    tenantId,
    { ...filters, status: undefined },
    actorScope,
  );
  const issueDate = invoiceCalendarDateRange(
    filters.startDate,
    filters.endDate,
  );
  const cursor = decodeReportGenerationCursor(pagination?.after);

  return prisma.$transaction(
    async (tx) => {
      await assertScopedUuidPaginationAnchor(
        cursor,
        (id) =>
          tx.invoices.findFirst({
            where: { ...where, id },
            select: { id: true },
          }),
        'Invalid invoice pagination cursor',
      );
      const generation = await invoiceListGeneration(tx, {
        tenantId,
        studentId: filters.studentId,
        status: filters.status,
        termId: filters.termId,
        issueDate,
        actorScope,
      });
      assertSameReportGeneration(cursor, generation);
      const ledgerPage = filters.status
        ? await readLedgerInvoiceListPage(
            tx,
            tenantId,
            filters,
            limit,
            cursor?.id,
            actorScope,
          )
        : undefined;
      const [rows, total] = await Promise.all([
        tx.invoices.findMany({
          where: ledgerPage ? { ...where, id: { in: ledgerPage.ids } } : where,
          ...(cursor ? { cursor: { id: cursor.id }, skip: 0 } : {}),
          take: limit + 1,
          include: {
            students: {
              select: {
                id: true,
                tenant_id: true,
                first_name: true,
                last_name: true,
                admission_number: true,
              },
            },
            terms: { select: { id: true, tenant_id: true, name: true } },
            academic_years: {
              select: { id: true, tenant_id: true, name: true },
            },
            invoiceItems: {
              where: { tenant_id: tenantId },
              orderBy: { id: 'asc' },
            },
          },
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        }),
        ledgerPage ? ledgerPage.total : tx.invoices.count({ where }),
      ]);
      const projected = await projectInvoiceLedgerMoney(
        tx,
        tenantId,
        rows,
        actorScope,
      );
      const safeRows = projected.map((row) => {
        assertInvoiceListRelationIdentity(row);
        const { tenant_id: _studentTenantId, ...student } = row.students;
        const { tenant_id: _yearTenantId, ...academicYear } =
          row.academic_years;
        const term = row.terms
          ? (({ tenant_id: _termTenantId, ...publicTerm }) => publicTerm)(
              row.terms,
            )
          : null;
        const invoiceItems = row.invoiceItems.map((item) => ({
          ...item,
          quantity: item.quantity ?? 1,
          unit_price: item.unit_price.toFixed(2),
          amount: item.amount?.toFixed(2) ?? null,
        }));
        return {
          ...row,
          subtotal: row.subtotal.toFixed(2),
          discount_amount: row.discount_amount?.toFixed(2) ?? null,
          total_amount: row.total_amount.toFixed(2),
          amount_paid:
            row.amount_paid == null
              ? null
              : new Prisma.Decimal(row.amount_paid).toFixed(2),
          balance:
            row.balance == null
              ? null
              : new Prisma.Decimal(row.balance).toFixed(2),
          students: student,
          terms: term,
          academic_years: academicYear,
          invoiceItems,
        };
      });
      return toGenerationBoundPage(safeRows, limit, total, generation);
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout: 10_000,
    },
  );
}

export { EMPTY_INVOICE_GENERATION };
