import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { assertScopedUuidPaginationAnchor } from '../common/scoped-pagination-anchor.helper';
import { readLedgerInvoiceListPage } from '../finance/invoice-ledger-list-page.helper';
import { projectInvoiceLedgerMoney } from '../finance/invoice-ledger-projection.helper';
import {
  invoiceOrganizationWhere,
  paymentOrganizationWhere,
} from '../finance/finance-organization-scope.helper';
import { assertFinanceCohortRelationIntegrity } from '../finance/finance-relation-integrity-preflight.helper';
import { invoiceListGeneration } from '../finance/invoice-list-generation.helper';
import { paymentListGeneration } from '../finance/payments-export-generation.helper';
import {
  assertSameReportGeneration,
  decodeReportGenerationCursor,
  toGenerationBoundPage,
} from '../finance/report-generation-cursor.helper';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import type { PrismaService } from '../prisma/prisma.service';
import { childStudentIds } from './financial-child-scope.helper';
import {
  withRecomputedBalance,
  withRecomputedBalances,
} from './invoice-balance.helper';

type InvoiceListQuery = {
  studentId?: unknown;
  status?: unknown;
  limit?: unknown;
  after?: unknown;
};

const pageLimit = (value: unknown) =>
  Math.min(Math.max(1, Number(value) || 100), 100);

const emptyPage = (limit: number) => ({
  data: [],
  meta: {
    total: 0,
    limit,
    hasMore: false,
    nextCursor: null,
    generation: '0'.repeat(32),
  },
});

function idsSql(ids: string[]): Prisma.Sql {
  return Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`));
}

/** Stable, counted alias page used by both staff and family-scoped Flutter reads. */
export async function readLegacyInvoicePage(
  prisma: PrismaService,
  tenantId: string,
  query: InvoiceListQuery,
  parentScopeUserId?: string,
  actorScope?: ActorOrganizationScope,
) {
  const limit = pageLimit(query.limit);
  const studentId =
    typeof query.studentId === 'string' && query.studentId
      ? query.studentId
      : undefined;
  const status =
    typeof query.status === 'string' && query.status ? query.status : undefined;
  const cursor = decodeReportGenerationCursor(
    typeof query.after === 'string' ? query.after : undefined,
  );

  return prisma.$transaction(
    async (tx) => {
      const childIds = parentScopeUserId
        ? await childStudentIds(tx, tenantId, parentScopeUserId)
        : null;
      if (
        childIds &&
        (childIds.length === 0 || (studentId && !childIds.includes(studentId)))
      ) {
        return emptyPage(limit);
      }
      const where: Prisma.invoicesWhereInput = {
        tenant_id: tenantId,
        deleted_at: null,
        ...invoiceOrganizationWhere(actorScope, tenantId),
        ...(studentId ? { student_id: studentId } : {}),
        ...(!studentId && childIds ? { student_id: { in: childIds } } : {}),
      };
      await assertScopedUuidPaginationAnchor(
        cursor,
        (id) =>
          tx.invoices.findFirst({
            where: { ...where, id },
            select: { id: true },
          }),
        'Invalid legacy invoice pagination cursor',
      );
      const generation = await invoiceListGeneration(tx, {
        tenantId,
        studentId,
        status,
        allowedStudentIds: childIds ?? undefined,
        actorScope,
      });
      assertSameReportGeneration(cursor, generation);
      const ledgerPage = status
        ? await readLedgerInvoiceListPage(
            tx,
            tenantId,
            { studentId, status },
            limit,
            cursor?.id,
            actorScope,
            childIds ?? undefined,
          )
        : undefined;
      const [rows, total] = await Promise.all([
        tx.invoices.findMany({
          where: ledgerPage ? { ...where, id: { in: ledgerPage.ids } } : where,
          ...(cursor ? { cursor: { id: cursor.id }, skip: 0 } : {}),
          take: limit + 1,
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          include: {
            students: { select: STUDENT_IDENTITY_SELECT },
            invoiceItems: { where: { tenant_id: tenantId } },
          },
        }),
        ledgerPage ? ledgerPage.total : tx.invoices.count({ where }),
      ]);
      const projected = await projectInvoiceLedgerMoney(
        tx,
        tenantId,
        withRecomputedBalances(rows),
        actorScope,
      );
      return toGenerationBoundPage(projected, limit, total, generation);
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout: 10_000,
    },
  );
}

export async function readLegacyInvoiceById(
  prisma: PrismaService,
  tenantId: string,
  id: string,
  parentScopeUserId?: string,
  actorScope?: ActorOrganizationScope,
) {
  return prisma.$transaction(
    async (tx) => {
      const childIds = parentScopeUserId
        ? await childStudentIds(tx, tenantId, parentScopeUserId)
        : null;
      if (childIds?.length === 0) return null;
      await assertFinanceCohortRelationIntegrity(tx, {
        tenantId,
        context: 'Legacy invoice detail',
        actorScope,
        invoiceFilter: Prisma.sql`
          AND integrity_base_invoice.id = ${id}::uuid
          ${childIds ? Prisma.sql`AND integrity_base_invoice.student_id IN (${idsSql(childIds)})` : Prisma.empty}
        `,
      });
      const invoice = await tx.invoices.findFirst({
        where: {
          id,
          tenant_id: tenantId,
          deleted_at: null,
          ...(childIds ? { student_id: { in: childIds } } : {}),
          ...invoiceOrganizationWhere(actorScope, tenantId),
        },
        include: {
          students: { select: STUDENT_IDENTITY_SELECT },
          invoiceItems: { where: { tenant_id: tenantId } },
        },
      });
      if (childIds && invoice && !childIds.includes(invoice.student_id)) {
        return null;
      }
      return invoice
        ? (
            await projectInvoiceLedgerMoney(
              tx,
              tenantId,
              [withRecomputedBalance(invoice)],
              actorScope,
            )
          )[0]
        : null;
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout: 10_000,
    },
  );
}

export async function readLegacyPaymentPage(
  prisma: PrismaService,
  tenantId: string,
  query: InvoiceListQuery,
  actorScope?: ActorOrganizationScope,
) {
  const limit = pageLimit(query.limit);
  const studentId =
    typeof query.studentId === 'string' && query.studentId
      ? query.studentId
      : undefined;
  const cursor = decodeReportGenerationCursor(
    typeof query.after === 'string' ? query.after : undefined,
  );
  const where: Prisma.paymentsWhereInput = {
    tenant_id: tenantId,
    deleted_at: null,
    ...paymentOrganizationWhere(actorScope, tenantId),
    ...(studentId ? { student_id: studentId } : {}),
  };
  return prisma.$transaction(
    async (tx) => {
      await assertScopedUuidPaginationAnchor(
        cursor,
        (id) =>
          tx.payments.findFirst({
            where: { ...where, id },
            select: { id: true },
          }),
        'Invalid legacy payment pagination cursor',
      );
      const generation = await paymentListGeneration(tx, {
        tenantId,
        studentId,
        actorScope,
      });
      assertSameReportGeneration(cursor, generation);
      const [rows, total] = await Promise.all([
        tx.payments.findMany({
          where,
          ...(cursor ? { cursor: { id: cursor.id }, skip: 0 } : {}),
          take: limit + 1,
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          include: {
            students: { select: STUDENT_IDENTITY_SELECT },
            invoices: true,
          },
        }),
        tx.payments.count({ where }),
      ]);
      return toGenerationBoundPage(rows, limit, total, generation);
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout: 10_000,
    },
  );
}
