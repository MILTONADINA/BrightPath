import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import { invoiceStatusFilter } from './invoice-status-filter.util';
import { Prisma } from '@prisma/client';

/**
 * InvoicesQueryService — read-side methods split from InvoicesService.
 * Handles findAll, findOne, findRecent, findUnpaid, getStats, getCollectionByGrade.
 */
@Injectable()
export class InvoicesQueryService {
  constructor(private prisma: PrismaService) {}

  async findAll(userId: string, studentId?: string, status?: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) return [];

    const where: Prisma.invoicesWhereInput = {
      tenant_id: user.tenant_id,
      deleted_at: null,
    };
    if (studentId) where.student_id = studentId;
    // Expand a comma-joined status list to `IN (...)`; mirrors the payments path.
    if (status) where.status = invoiceStatusFilter(status);

    return this.prisma.invoices.findMany({
      where,
      take: 100,
      include: {
        students: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
          },
        },
        invoiceItems: true,
      },
      orderBy: { issue_date: 'desc' },
    });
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

    if (!user?.tenant_id) {
      return {
        totalInvoiced: 0,
        totalCollected: 0,
        totalPending: 0,
        totalInvoices: 0,
        paidCount: 0,
        pendingCount: 0,
        overdueCount: 0,
      };
    }

    const aggregations = await this.prisma.invoices.aggregate({
      where: { tenant_id: user.tenant_id, deleted_at: null },
      _sum: { total_amount: true, amount_paid: true },
      _count: { id: true },
    });

    const paidCount = await this.prisma.invoices.count({
      where: { tenant_id: user.tenant_id, deleted_at: null, status: 'paid' },
    });

    const pendingCount = await this.prisma.invoices.count({
      where: {
        tenant_id: user.tenant_id,
        deleted_at: null,
        status: { in: ['pending', 'draft'] },
      },
    });

    const overdueCount = await this.prisma.invoices.count({
      where: { tenant_id: user.tenant_id, deleted_at: null, status: 'overdue' },
    });

    const totalInvoiced = Number(aggregations._sum.total_amount) || 0;
    const totalCollected = Number(aggregations._sum.amount_paid) || 0;

    return {
      totalInvoiced,
      totalCollected,
      totalPending: totalInvoiced - totalCollected,
      totalInvoices: aggregations._count.id || 0,
      paidCount,
      pendingCount,
      overdueCount,
    };
  }
}
