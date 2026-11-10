import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { PaymentsQueryDto } from './dto/payments-query.dto';
import { buildCreatedAtRange, csv } from './payments-scope.util';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { paymentOrganizationWhere } from './finance-organization-scope.helper';
import { assertScopedUuidPaginationAnchor } from '../common/scoped-pagination-anchor.helper';
import {
  assertSameReportGeneration,
  decodeReportGenerationCursor,
  toGenerationBoundPage,
} from './report-generation-cursor.helper';
import { paymentListGeneration } from './payments-export-generation.helper';
import { assertPaymentListRelationIdentity } from './payment-invoice-relation-identity.helper';
import { scopeDigest, transactionAsOf } from '../common/list-snapshot.helper';

const STUDENT_SELECT = {
  id: true,
  tenant_id: true,
  first_name: true,
  last_name: true,
  admission_number: true,
} as const;

export async function findPaymentsList(
  prisma: PrismaService,
  userId: string,
  query: PaymentsQueryDto,
  actorScope?: ActorOrganizationScope,
) {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  const limit = Math.min(Math.max(1, Number(query.limit) || 100), 100); // justified: bounded pagination count, not money.
  if (!profile?.tenant_id) {
    return {
      data: [],
      meta: {
        total: 0,
        limit,
        hasMore: false,
        nextCursor: null,
        generation: '0'.repeat(32),
      },
    };
  }

  const tenantId = profile.tenant_id;
  const where: Prisma.paymentsWhereInput = {
    tenant_id: tenantId,
    deleted_at: null,
    ...paymentOrganizationWhere(actorScope, tenantId),
    ...(query.student_id ? { student_id: query.student_id } : {}),
    ...(query.status ? { status: csv(query.status) } : {}),
    ...(query.method ? { payment_method: csv(query.method) } : {}),
  };
  const createdAt = await buildCreatedAtRange(
    prisma,
    tenantId,
    query.start_date,
    query.end_date,
  );
  if (createdAt) where.created_at = createdAt;
  const cursor = decodeReportGenerationCursor(query.after);
  return prisma.$transaction(
    async (tx) => {
      await assertScopedUuidPaginationAnchor(
        cursor,
        (id) =>
          tx.payments.findFirst({
            where: { ...where, id },
            select: { id: true },
          }),
        'Invalid payment pagination cursor',
      );
      const generation = await paymentListGeneration(tx, {
        tenantId,
        studentId: query.student_id,
        status: query.status,
        method: query.method,
        createdAt,
        actorScope,
      });
      assertSameReportGeneration(cursor, generation);
      const asOf = await transactionAsOf(tx);
      const [rows, total] = await Promise.all([
        tx.payments.findMany({
          where,
          ...(cursor ? { cursor: { id: cursor.id }, skip: 0 } : {}),
          take: limit + 1,
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          include: {
            students: { select: STUDENT_SELECT },
            invoices: {
              select: {
                id: true,
                invoice_number: true,
                student_id: true,
                tenant_id: true,
              },
            },
          },
        }),
        tx.payments.count({ where }),
      ]);
      const safeRows = rows.map((row) => {
        assertPaymentListRelationIdentity(row);
        const { tenant_id: _studentTenantId, ...student } = row.students;
        const invoice = row.invoices
          ? (({
              student_id: _relationStudentId,
              tenant_id: _invoiceTenantId,
              ...publicInvoice
            }) => publicInvoice)(row.invoices)
          : null;
        return { ...row, students: student, invoices: invoice };
      });
      // US-52.2 / FR-002: `total` is the cohort count taken in this snapshot.
      // `page_count` is only this page; `cohort_total` carries completeness,
      // as_of and the scope digest of the exact set it counts.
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
            student_id: query.student_id ?? null,
            status: query.status ?? null,
            method: query.method ?? null,
            created_at: createdAt ?? null,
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
