import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import type { InvoiceStatsScope } from './invoice-stats.helper';
import { getActorScopedInvoiceStats } from './invoice-stats-scope.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  invoiceOrganizationWhere,
  paymentOrganizationWhere,
} from './finance-organization-scope.helper';
import {
  findUnpaidInvoiceCandidates,
  type ReconciliationPageRequest,
} from './reconciliation-candidates-page.helper';
import { readCompleteSet } from '../common/complete-read.helper';
import { findRecentInvoices } from './invoice-recent-read.helper';
import { assertInvoicePaymentRelationIdentity } from './invoice-relation-identity.helper';
import { findInvoiceListPage } from './invoice-list-page.helper';
import { Prisma } from '@prisma/client';
import { projectInvoiceLedgerMoney } from './invoice-ledger-projection.helper';
import {
  assertFinanceCohortRelationIntegrity,
  readFinanceCohortSnapshot,
} from './finance-relation-integrity-preflight.helper';

@Injectable()
export class InvoicesQueryService {
  constructor(private prisma: PrismaService) {}

  async findAll(
    userId: string,
    studentId?: string,
    status?: string,
    filters?: { startDate?: string; endDate?: string; termId?: string },
    pagination?: { limit: number; after?: string },
    actorScope?: ActorOrganizationScope,
  ) {
    return findInvoiceListPage(
      this.prisma,
      userId,
      { studentId, status, ...filters },
      pagination,
      actorScope,
    );
  }

  async findOne(
    userId: string,
    id: string,
    actorScope?: ActorOrganizationScope,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) {
      throw new NotFoundException('Invoice not found');
    }
    const tenantId = user.tenant_id;
    const invoice = await readFinanceCohortSnapshot(
      this.prisma,
      {
        tenantId,
        context: 'Invoice detail',
        actorScope,
        invoiceFilter: Prisma.sql`AND integrity_base_invoice.id = ${id}::uuid`,
        paymentFilter: Prisma.sql`AND integrity_base_payment.invoice_id = ${id}::uuid`,
      },
      async (tx) => {
        const row = await tx.invoices.findFirst({
          where: {
            id,
            tenant_id: tenantId,
            deleted_at: null,
            ...invoiceOrganizationWhere(actorScope, tenantId),
          },
          include: {
            students: {
              select: {
                id: true,
                first_name: true,
                last_name: true,
                admission_number: true,
                guardian_name: true,
                guardian_phone: true,
              },
            },
            terms: { select: { id: true, name: true } },
            academic_years: { select: { id: true, name: true } },
            invoiceItems: { where: { tenant_id: tenantId } },
            payments: {
              where: paymentOrganizationWhere(actorScope, tenantId),
            },
          },
        });
        if (!row) return null;
        return (
          await projectInvoiceLedgerMoney(tx, tenantId, [row], actorScope)
        )[0];
      },
    );
    if (!invoice) throw new NotFoundException('Invoice not found');
    assertInvoicePaymentRelationIdentity(invoice);
    return invoice;
  }

  async findRecent(
    userId: string,
    limit: number,
    actorScope?: ActorOrganizationScope,
  ) {
    return findRecentInvoices(this.prisma, userId, limit, actorScope);
  }

  findUnpaid(
    userId: string,
    actorScope?: ActorOrganizationScope,
    pagination?: ReconciliationPageRequest,
  ) {
    return findUnpaidInvoiceCandidates(
      this.prisma,
      userId,
      actorScope,
      pagination,
    );
  }

  async findUnpaidByStudent(
    userId: string,
    studentId: string,
    actorScope?: ActorOrganizationScope,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) return [];
    const tenantId = user.tenant_id;

    return this.prisma.$transaction(
      async (tx) => {
        await assertFinanceCohortRelationIntegrity(tx, {
          tenantId,
          context: 'Outstanding student invoices',
          actorScope,
          invoiceFilter: Prisma.sql`
            AND integrity_base_invoice.student_id = ${studentId}::uuid
            AND integrity_base_invoice.status IN (${Prisma.join(
              OUTSTANDING_INVOICE_STATUSES,
            )})
          `,
        });
        return projectInvoiceLedgerMoney(
          tx,
          tenantId,
          await readCompleteSet(
            "this student's outstanding invoices for payment matching",
            (take, cursorId) =>
              tx.invoices.findMany({
                where: {
                  tenant_id: tenantId,
                  student_id: studentId,
                  deleted_at: null,
                  status: { in: OUTSTANDING_INVOICE_STATUSES },
                  ...invoiceOrganizationWhere(actorScope, tenantId),
                },
                take,
                ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
                include: {
                  students: {
                    select: {
                      first_name: true,
                      last_name: true,
                      admission_number: true,
                    },
                  },
                },
                orderBy: [{ due_date: 'asc' }, { id: 'asc' }],
              }),
            { pageSize: 100, ceiling: 5_000 },
          ),
          actorScope,
        );
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
        timeout: 30_000,
      },
    );
  }

  getStats(
    userId: string,
    scope: InvoiceStatsScope = {},
    actorScope?: ActorOrganizationScope,
  ) {
    return getActorScopedInvoiceStats(this.prisma, userId, scope, actorScope);
  }
}
