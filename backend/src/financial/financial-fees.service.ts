import { Injectable, BadRequestException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { buildInvoiceUpdateData } from './invoice-update.helper';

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
    const rawItems = (data.items as Array<Record<string, unknown>>) || [];
    // Normalize and validate each line item up front so a non-numeric,
    // NaN, infinite, or negative quantity/unit_price can never persist a
    // bogus (e.g. NaN) total_amount/amount onto the invoice.
    const items = rawItems.map((item, index) => {
      const quantity = Number(item.quantity);
      const unitPrice = Number(item.unit_price);
      if (!Number.isFinite(quantity) || quantity < 0) {
        throw new BadRequestException(
          `Invoice item ${index}: quantity must be a non-negative number`,
        );
      }
      if (!Number.isFinite(unitPrice) || unitPrice < 0) {
        throw new BadRequestException(
          `Invoice item ${index}: unit_price must be a non-negative number`,
        );
      }
      const amount = Math.round(quantity * unitPrice * 100) / 100;
      return {
        description: item.description as string,
        quantity,
        unit_price: unitPrice,
        amount,
        fee_structure_id: item.fee_structure_id as string | undefined,
      };
    });
    const totalAmount =
      Math.round(items.reduce((sum, item) => sum + item.amount, 0) * 100) / 100;
    return this.prisma.invoices.create({
      data: {
        tenant_id: tenantId,
        student_id: data.student_id as string,
        academic_year_id: data.academic_year_id as string,
        term_id: data.term_id as string,
        issue_date: new Date(),
        due_date: new Date(data.due_date as string),
        invoice_number: `INV-${randomUUID().split('-')[0].toUpperCase()}`,
        // 'pending' = issued, awaiting payment (canonical). Was 'issued', which
        // every outstanding/reconciliation query silently missed.
        status: 'pending',
        created_by: userId,
        total_amount: totalAmount,
        balance: totalAmount,
        invoiceItems: {
          create: items.map((item) => ({
            tenant_id: tenantId,
            description: item.description,
            quantity: item.quantity,
            unit_price: item.unit_price,
            amount: item.amount,
            fee_structure_id: item.fee_structure_id,
          })),
        },
      },
      include: { invoiceItems: true },
    });
  }

  async findAllInvoices(
    tenantId: string,
    query: Record<string, unknown>,
    // When the caller is a parent/student (not staff), restrict the result to
    // the linked children — otherwise omitting studentId would expose EVERY
    // student's invoices in the tenant.
    parentScopeUserId?: string,
  ) {
    const where: Record<string, unknown> = { tenant_id: tenantId };
    if (query.studentId) where.student_id = query.studentId;
    if (query.status) where.status = query.status;
    if (parentScopeUserId) {
      const childIds = await this.childStudentIds(tenantId, parentScopeUserId);
      // Intersect with any requested studentId; fail closed if none linked.
      if (query.studentId) {
        if (!childIds.includes(query.studentId as string)) return [];
      } else {
        where.student_id = { in: childIds };
      }
    }
    return this.prisma.invoices.findMany({
      where: where as {
        tenant_id: string;
        student_id?: string | { in: string[] };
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

  /** student_ids linked to the given guardian user (parent → their children). */
  private async childStudentIds(
    tenantId: string,
    userId: string,
  ): Promise<string[]> {
    const links = await this.prisma.student_guardians.findMany({
      where: { tenant_id: tenantId, guardians: { user_id: userId } },
      select: { student_id: true },
      take: 100,
    });
    return links.map((l) => l.student_id);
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
    // R18-03: the paid amount maps to the real `amount_paid` column (Decimal),
    // not the non-existent `paid_amount`; the helper also recomputes status.
    const updateData = await buildInvoiceUpdateData(
      this.prisma,
      tenantId,
      id,
      data,
    );
    return this.prisma.invoices.updateMany({
      where: { id, tenant_id: tenantId },
      data: updateData,
    });
  }
}
