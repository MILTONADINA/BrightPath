import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import { buildInvoiceListWhere } from './invoice-list-where.helper';
import { computeInvoiceStats, emptyInvoiceStats } from './invoice-stats.helper';
import {
  createdAtCursorFilter,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';

/** InvoicesQueryService — read-side methods (findAll/findOne/findRecent/findUnpaid/getStats) split from InvoicesService. */
@Injectable()
export class InvoicesQueryService {
  constructor(private prisma: PrismaService) {}

  async findAll(
    userId: string,
    studentId?: string,
    status?: string,
    filters?: { startDate?: string; endDate?: string; termId?: string },
    pagination?: { limit: number; after?: string },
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
    const where = buildInvoiceListWhere(user.tenant_id, {
      studentId,
      status,
      ...filters,
    });
    const cursor = decodeCreatedAtCursor(pagination?.after);
    const cursorFilter = createdAtCursorFilter(cursor, 'desc');
    const pageWhere = cursor ? { AND: [where, cursorFilter] } : where;
    const limit = pagination
      ? Math.min(Math.max(1, Number(pagination.limit) || 100), 100)
      : 100;
    const rows = await this.prisma.invoices.findMany({
      where: pageWhere,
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
        // Term / academic-year labels power the invoice sub-label on the student fees page.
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

  async findOne(userId: string, id: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      return null;
    }

    return this.prisma.invoices.findUnique({
      where: { id, tenant_id: user.tenant_id, deleted_at: null },
      include: {
        // Detail page renders student name/admission/guardian + term label.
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

  async findRecent(userId: string, limit: number) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) return [];

    return this.prisma.invoices.findMany({
      where: { tenant_id: user.tenant_id, deleted_at: null },
      take: Math.min(Math.max(Number(limit) || 10, 1), 100),
      orderBy: { created_at: 'desc' },
      include: {
        students: {
          select: { first_name: true, last_name: true, admission_number: true },
        },
      },
    });
  }

  async findUnpaid(userId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) return [];

    return this.prisma.invoices.findMany({
      where: {
        tenant_id: user.tenant_id,
        deleted_at: null,
        status: { in: OUTSTANDING_INVOICE_STATUSES },
      },
      take: 100,
      include: {
        students: {
          select: { first_name: true, last_name: true, admission_number: true },
        },
      },
      orderBy: { due_date: 'asc' },
    });
  }

  /** Outstanding invoices for one student (payment-matching / parent fee views). */
  async findUnpaidByStudent(userId: string, studentId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) return [];

    return this.prisma.invoices.findMany({
      where: {
        tenant_id: user.tenant_id,
        student_id: studentId,
        deleted_at: null,
        status: { in: OUTSTANDING_INVOICE_STATUSES },
      },
      take: 100,
      include: {
        students: {
          select: { first_name: true, last_name: true, admission_number: true },
        },
      },
      orderBy: { due_date: 'asc' },
    });
  }

  async getStats(userId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) return emptyInvoiceStats();

    return computeInvoiceStats(this.prisma, user.tenant_id);
  }
}
