import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import { buildInvoiceListWhere } from './invoice-list-where.helper';
import type { InvoiceStatsScope } from './invoice-stats.helper';
import { getActorScopedInvoiceStats } from './invoice-stats-scope.helper';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { invoiceOrganizationWhere } from './finance-organization-scope.helper';
import {
  findUnpaidInvoiceCandidates,
  type ReconciliationPageRequest,
} from './reconciliation-candidates-page.helper';
import { readCompleteSet } from '../common/complete-read.helper';
import { findRecentInvoices } from './invoice-recent-read.helper';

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
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) {
      if (!pagination) return [];
      const { limit } = pagination;
      return {
        data: [],
        meta: { total: 0, limit, hasMore: false, nextCursor: null },
      };
    }
    const where = buildInvoiceListWhere(
      user.tenant_id,
      {
        studentId,
        status,
        ...filters,
      },
      actorScope,
    );
    const cursor = decodeCreatedAtCursor(pagination?.after);
    const limit = pagination
      ? Math.min(Math.max(1, Number(pagination.limit) || 100), 100)
      : 100;
    const rows = await this.prisma.invoices.findMany({
      where,
      ...createdAtCursorArgs(cursor),
      take: pagination ? limit + 1 : limit,
      include: {
        students: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
          },
        },
        terms: { select: { name: true } },
        academic_years: { select: { name: true } },
        invoiceItems: true,
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    });
    if (!pagination) return rows;
    const total = await this.prisma.invoices.count({ where });
    return toCursorPage(rows, limit, total);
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
      return null;
    }
    return this.prisma.invoices.findFirst({
      where: {
        id,
        tenant_id: user.tenant_id,
        deleted_at: null,
        ...invoiceOrganizationWhere(actorScope),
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
        terms: { select: { name: true } },
        invoiceItems: true,
        payments: true,
      },
    });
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

    return readCompleteSet(
      "this student's outstanding invoices for payment matching",
      (take, cursorId) =>
        this.prisma.invoices.findMany({
          where: {
            tenant_id: user.tenant_id!,
            student_id: studentId,
            deleted_at: null,
            status: { in: OUTSTANDING_INVOICE_STATUSES },
            ...invoiceOrganizationWhere(actorScope),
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
