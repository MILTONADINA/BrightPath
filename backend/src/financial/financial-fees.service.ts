import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { buildInvoiceUpdateData } from './invoice-update.helper';
import { buildInvoiceCreateData } from './invoice-create.helper';
import { assertFeeStructureFksInTenant } from '../finance/fee-structure-fk-guard';

@Injectable()
export class FinancialFeesService {
  constructor(private readonly prisma: PrismaService) {}

  // ============================================================================
  // FEE STRUCTURES
  // ============================================================================

  async createFeeStructure(tenantId: string, data: Record<string, unknown>) {
    // R43-01: validate the client academic_year_id/grade_level_id belong to the
    // caller's tenant before the write — the parallel finance/ module guarded
    // this in R41-03 but this financial/ path was the un-swept sibling, and
    // findAllFeeStructures eager-joins academic_years/grade_levels (include-leak).
    await assertFeeStructureFksInTenant(this.prisma, tenantId, {
      academic_year_id: data.academic_year_id as string | undefined,
      grade_level_id: data.grade_level_id as string | undefined,
    });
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
    // R43-01: a PATCH that re-points academic_year_id/grade_level_id must also
    // validate the new FKs are in-tenant (only the present fields are checked).
    await assertFeeStructureFksInTenant(this.prisma, tenantId, {
      academic_year_id: data.academic_year_id as string | undefined,
      grade_level_id: data.grade_level_id as string | undefined,
    });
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

  /**
   * R21-02: POST /financial/invoices. The body is the scalar CreateInvoiceDto
   * (`student_id`, `amount`, …); buildInvoiceCreateData validates the student is
   * in the caller's tenant, derives academic_year_id from the current academic
   * year, and anchors total_amount/balance on the validated `amount` (the old
   * code read a stripped `items[]` → total 0 and a stripped academic_year_id FK
   * → 500). Mirrors finance/invoices.service.ts (R9-07).
   */
  async createInvoice(
    tenantId: string,
    userId: string,
    data: Record<string, unknown>,
  ) {
    const createData = await buildInvoiceCreateData(
      this.prisma,
      tenantId,
      userId,
      data,
    );
    return this.prisma.invoices.create({
      data: createData,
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

  async findOneInvoice(tenantId: string, id: string, parentScopeUserId?: string) {
    const invoice = await this.prisma.invoices.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        students: { include: { profiles: true } },
        invoiceItems: true,
      },
    });
    // R49-01: a parent/student caller may only read an invoice for one of their
    // OWN children. The list endpoint already scopes this way; the single-fetch
    // did not, so a guessed invoice id leaked another family's financial record
    // + guardian PII (the students.profiles join). Return the same null as
    // not-found so this is not an existence oracle.
    if (parentScopeUserId) {
      if (!invoice) return null;
      const childIds = await this.childStudentIds(tenantId, parentScopeUserId);
      if (!invoice.student_id || !childIds.includes(invoice.student_id)) {
        return null;
      }
    }
    return invoice;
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
