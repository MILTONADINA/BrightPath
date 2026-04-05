import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { Prisma } from '@prisma/client';

export interface InvoiceItemDto {
  description: string;
  amount: number;
  fee_profile_id?: string;
  quantity?: number;
  unit_price?: number;
}

import { CreateInvoiceWithItemsDto } from './dto/create-invoice.dto';

@Injectable()
export class InvoicesService {
  constructor(private prisma: PrismaService) {}

  async create(userId: string, data: CreateInvoiceWithItemsDto) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      throw new DomainException(ErrorCode.TENANT_NOT_FOUND, 'User does not have a tenant assigned');
    }

    const { items, academic_year_id, student_id, ...invoiceData } = data;

    return this.prisma.invoices.create({
      data: {
        ...invoiceData,
        issue_date: new Date(invoiceData.issue_date),
        due_date: new Date(invoiceData.due_date),
        academic_year_id,
        student_id,
        created_by: userId,
        tenant_id: user.tenant_id!,
        invoiceItems:
          items && Array.isArray(items)
            ? {
                create: items.map((item) => ({
                  tenant_id: user.tenant_id!,
                  description: item.description,
                  amount: item.amount,
                  fee_structure_id: item.fee_profile_id,
                  quantity: item.quantity || 1,
                  unit_price: item.unit_price || item.amount,
                })),
              }
            : undefined,
      },
      include: {
        invoiceItems: true,
      },
    });
  }

  async findAll(userId: string, studentId?: string, status?: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      return [];
    }

    const where: Prisma.invoicesWhereInput = {
      tenant_id: user.tenant_id,
      deleted_at: null,
    };
    if (studentId) where.student_id = studentId;
    if (status) where.status = status;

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
        students: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
          },
        },
        invoiceItems: true,
        payments: true,
      },
    });
  }

  async update(
    userId: string,
    id: string,
    data: Prisma.invoicesUncheckedUpdateInput,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      throw new DomainException(ErrorCode.TENANT_NOT_FOUND, 'User does not have a tenant assigned');
    }

    return this.prisma.invoices.update({
      where: { id, tenant_id: user.tenant_id },
      data,
      include: { invoiceItems: true },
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
      take: limit,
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
        status: { in: ['pending', 'partial', 'overdue'] },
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
      _sum: {
        total_amount: true,
        amount_paid: true,
      },
      _count: {
        id: true,
      },
    });

    const paidCount = await this.prisma.invoices.count({
      where: { tenant_id: user.tenant_id, deleted_at: null, status: 'paid' },
    });

    const pendingCount = await this.prisma.invoices.count({
      where: {
        tenant_id: user.tenant_id,
        status: { in: ['pending', 'draft'] },
      },
    });

    const overdueCount = await this.prisma.invoices.count({
      where: { tenant_id: user.tenant_id, status: 'overdue' },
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

  async getCollectionByGrade(userId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) return [];

    const invoices = await this.prisma.invoices.findMany({
      where: {
        tenant_id: user.tenant_id,
        status: { in: ['paid', 'partial'] },
      },
      take: 100,
      include: {
        students: {
          select: {
            student_enrollments: {
              where: { status: 'enrolled' },
              take: 1,
              orderBy: { enrollment_date: 'desc' },
              select: { grade_level_id: true },
            },
          },
        },
      },
    });

    // We need grade names. Fetch all grade levels for tenant to map IDs.
    const grades = await this.prisma.grade_levels.findMany({
      where: { tenant_id: user.tenant_id },
      select: { id: true, name: true },
      take: 200,
    });
    const gradeMap = new Map(grades.map((g) => [g.id, g.name]));

    const byGrade: Record<string, number> = {};
    for (const inv of invoices) {
      const enroll = inv.students?.student_enrollments?.[0];
      const gradeId = enroll?.grade_level_id;
      const gradeName = gradeId
        ? gradeMap.get(gradeId) || 'Unknown'
        : 'Unknown';

      byGrade[gradeName] =
        (byGrade[gradeName] || 0) + Number(inv.amount_paid || 0);
    }

    return Object.entries(byGrade).map(([grade, amount]) => ({
      grade,
      amount,
    }));
  }
}
