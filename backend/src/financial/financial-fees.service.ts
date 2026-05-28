import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class FinancialFeesService {
  constructor(private readonly prisma: PrismaService) {}

  // ============================================================================
  // FEE STRUCTURES
  // ============================================================================

  async createFeeStructure(tenantId: string, data: Record<string, unknown>) {
    return this.prisma.fee_structures.create({
      data: {
        tenant_id: tenantId,
        academic_year_id: data.academic_year_id as string,
        name: data.name as string,
        category: data.category as string,
        amount: data.amount as number,
        billing_frequency: (data.billing_frequency as string) || '',
        grade_level_id: (data.grade_level_id as string) || undefined,
        is_mandatory: (data.is_mandatory as boolean) ?? true,
        is_active: (data.is_active as boolean) ?? true,
      },
    });
  }

  async findAllFeeStructures(tenantId: string) {
    return this.prisma.fee_structures.findMany({
      where: { tenant_id: tenantId, is_active: true },
      take: 100,
      orderBy: { created_at: 'desc' },
      include: { grade_levels: true, academic_years: true },
    });
  }

  async updateFeeStructure(
    tenantId: string,
    id: string,
    data: Record<string, unknown>,
  ) {
    return this.prisma.fee_structures.updateMany({
      where: { id, tenant_id: tenantId },
      data: { ...data, updated_at: new Date() },
    });
  }

  async deleteFeeStructure(tenantId: string, id: string) {
    return this.prisma.fee_structures.updateMany({
      where: { id, tenant_id: tenantId },
      data: { is_active: false, updated_at: new Date() },
    });
  }

  // ============================================================================
  // INVOICES
  // ============================================================================

  async createInvoice(
    tenantId: string,
    userId: string,
    data: Record<string, unknown>,
  ) {
    const items = (data.items as Array<Record<string, unknown>>) || [];
    const totalAmount = items.reduce(
      (sum: number, item: Record<string, unknown>) =>
        sum + (item.quantity as number) * (item.unit_price as number),
      0,
    );
    return this.prisma.invoices.create({
      data: {
        tenant_id: tenantId,
        student_id: data.student_id as string,
        academic_year_id: data.academic_year_id as string,
        term_id: data.term_id as string,
        issue_date: new Date(),
        due_date: new Date(data.due_date as string),
        invoice_number: `INV-${randomUUID().split('-')[0].toUpperCase()}`,
        status: 'issued',
        created_by: userId,
        total_amount: totalAmount,
        balance: totalAmount,
        invoiceItems: {
          create: items.map((item: Record<string, unknown>) => ({
            tenant_id: tenantId,
            description: item.description as string,
            quantity: item.quantity as number,
            unit_price: item.unit_price as number,
            amount: (item.quantity as number) * (item.unit_price as number),
            fee_structure_id: item.fee_structure_id as string | undefined,
          })),
        },
      },
      include: { invoiceItems: true },
    });
  }

  async findAllInvoices(tenantId: string, query: Record<string, unknown>) {
    const where: Record<string, unknown> = { tenant_id: tenantId };
    if (query.studentId) where.student_id = query.studentId;
    if (query.status) where.status = query.status;
    return this.prisma.invoices.findMany({
      where: where as {
        tenant_id: string;
        student_id?: string;
        status?: string;
      },
      take: 100,
      orderBy: { created_at: 'desc' },
      include: {
        students: { include: { profiles: true } },
        invoiceItems: true,
      },
    });
  }

  async findOneInvoice(tenantId: string, id: string) {
    return this.prisma.invoices.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        students: { include: { profiles: true } },
        invoiceItems: true,
      },
    });
  }

  async updateInvoice(
    tenantId: string,
    id: string,
    data: Record<string, unknown>,
  ) {
    return this.prisma.invoices.updateMany({
      where: { id, tenant_id: tenantId },
      data: { ...data, updated_at: new Date() },
    });
  }
}
