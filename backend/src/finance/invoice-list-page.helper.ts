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
import { scopeDigest, transactionAsOf } from '../common/list-snapshot.helper';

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
  const where = buildInvoiceListWhere(tenantId, filters, actorScope);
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
      const asOf = await transactionAsOf(tx);
      const [rows, total] = await Promise.all([
        tx.invoices.findMany({
          where,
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
        tx.invoices.count({ where }),
      ]);
      const safeRows = rows.map((row) => {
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
          amount_paid: row.amount_paid?.toFixed(2) ?? null,
          balance: row.balance?.toFixed(2) ?? null,
          students: student,
          terms: term,
          academic_years: academicYear,
          invoiceItems,
        };
      });
      // US-52.1 / FR-002: `total` is the cohort COUNT of invoices taken in this
      // snapshot (a count, not money, so no currency applies). `page_count` is
      // this page only; `cohort_total` carries completeness, as_of and scope.
      const page = toGenerationBoundPage(safeRows, limit, total, generation);
      return {
        data: page.data,
        meta: {
          ...page.meta,
          cohort_total: total,
          page_count: page.data.length,
          completeness: 'SNAPSHOT' as const,
          as_of: asOf,
          scope_digest: scopeDigest({
            tenant_id: tenantId,
            scope: actorScope?.tenantWide
              ? 'TENANT'
              : [...(actorScope?.organizationIds ?? [])].sort(),
            student_id: filters.studentId ?? null,
            status: filters.status ?? null,
            term_id: filters.termId ?? null,
            issue_date: issueDate ?? null,
          }),
        },
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout: 10_000,
    },
  );
}

export { EMPTY_INVOICE_GENERATION };
