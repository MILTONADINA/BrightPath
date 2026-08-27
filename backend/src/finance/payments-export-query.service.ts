import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PaymentsQueryDto } from './dto/payments-query.dto';
import { buildCreatedAtRange, csv } from './payments-scope.util';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { assertScopedUuidPaginationAnchor } from '../common/scoped-pagination-anchor.helper';
import { paymentOrganizationWhere } from './finance-organization-scope.helper';
import {
  assertSameReportGeneration,
  decodeReportGenerationCursor,
  toGenerationBoundPage,
} from './report-generation-cursor.helper';
import { paymentExportGeneration } from './payments-export-generation.helper';
import { assertPaymentListRelationIdentity } from './payment-invoice-relation-identity.helper';

const EXPORT_STUDENT_SELECT = {
  id: true,
  tenant_id: true,
  first_name: true,
  last_name: true,
  admission_number: true,
} as const;
const EMPTY_EXPORT_GENERATION = '0'.repeat(32);

@Injectable()
export class PaymentsExportQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(
    userId: string,
    query: PaymentsQueryDto,
    actorScope?: ActorOrganizationScope,
  ) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    const limit = Math.min(Math.max(1, Number(query.limit) || 100), 100); // justified: bounded export page count, not money.
    if (!profile?.tenant_id) {
      return {
        data: [],
        meta: {
          total: 0,
          limit,
          hasMore: false,
          nextCursor: null,
          generation: EMPTY_EXPORT_GENERATION,
        },
      };
    }

    const organizationWhere = paymentOrganizationWhere(
      actorScope,
      profile.tenant_id,
    );
    const where: Prisma.paymentsWhereInput = {
      tenant_id: profile.tenant_id,
      deleted_at: null,
      AND: [
        { students: { is: { tenant_id: profile.tenant_id } } },
        {
          OR: [
            { invoice_id: null },
            { invoices: { is: { tenant_id: profile.tenant_id } } },
          ],
        },
        ...(Object.keys(organizationWhere).length ? [organizationWhere] : []),
      ],
    };
    if (query.student_id) where.student_id = query.student_id;
    if (query.status) where.status = csv(query.status);
    if (query.method) where.payment_method = csv(query.method);
    const createdAt = await buildCreatedAtRange(
      this.prisma,
      profile.tenant_id,
      query.start_date,
      query.end_date,
    );
    if (createdAt) where.created_at = createdAt;

    const cursor = decodeReportGenerationCursor(query.after);
    return this.prisma.$transaction(
      async (tx) => {
        await assertScopedUuidPaginationAnchor(
          cursor,
          (id) =>
            tx.payments.findFirst({
              where: { ...where, id },
              select: { id: true },
            }),
          'Invalid payment export pagination cursor',
        );
        const generation = await paymentExportGeneration(tx, {
          tenantId: profile.tenant_id!,
          studentId: query.student_id,
          status: query.status,
          method: query.method,
          createdAt,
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
              students: { select: EXPORT_STUDENT_SELECT },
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
        return toGenerationBoundPage(safeRows, limit, total, generation);
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
        timeout: 10_000,
      },
    );
  }
}
