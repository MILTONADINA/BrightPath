import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { updateInvoiceWithPaidCas } from './invoice-update.helper';
import { createFinancialInvoiceSerialized } from './invoice-create.helper';
import { assertFeeStructureFksInTenant } from '../finance/fee-structure-fk-guard';
// prettier-ignore
import { findExistingFeeStructure, buildFeeStructureCreateData } from './fee-structure-dedup.helper';
import { childStudentIds } from './financial-child-scope.helper';
import { buildFeeStructureUpdateData } from './fee-structure-update.helper';
import {
  withRecomputedBalance,
  withRecomputedBalances,
} from './invoice-balance.helper';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { Prisma } from '@prisma/client';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';

@Injectable()
export class FinancialFeesService {
  constructor(private readonly prisma: PrismaService) {}

  // ===================== FEE STRUCTURES =====================

  async createFeeStructure(tenantId: string, data: Record<string, unknown>) {
    // R43-01: validate client academic_year_id/grade_level_id are in-tenant before write.
    await assertFeeStructureFksInTenant(this.prisma, tenantId, {
      academic_year_id: data.academic_year_id as string | undefined,
      grade_level_id: data.grade_level_id as string | undefined,
    });
    return withNaturalKeyLock(
      this.prisma,
      'fee-structure',
      [
        tenantId,
        data.academic_year_id,
        data.grade_level_id ?? null,
        data.name,
        data.category,
      ],
      async (tx) => {
        const existing = await findExistingFeeStructure(tx, tenantId, data);
        if (existing) return existing;
        return tx.fee_structures.create({
          data: buildFeeStructureCreateData(tenantId, data),
        });
      },
    );
  }

  async findAllFeeStructures(tenantId: string) {
    return this.prisma.fee_structures.findMany({
      where: { tenant_id: tenantId, is_active: true, deleted_at: null },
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
    // R43-01: a PATCH re-pointing academic_year_id/grade_level_id must revalidate the FKs are in-tenant (only present fields checked).
    await assertFeeStructureFksInTenant(this.prisma, tenantId, {
      academic_year_id: data.academic_year_id as string | undefined,
      grade_level_id: data.grade_level_id as string | undefined,
    });
    // R55-sib: explicit allowlist (no raw `{...data}` spread) — drift fails tsc.
    return this.prisma.fee_structures.updateMany({
      where: { id, tenant_id: tenantId },
      data: buildFeeStructureUpdateData(data),
    });
  }

  async deleteFeeStructure(tenantId: string, id: string) {
    return this.prisma.fee_structures.updateMany({
      where: { id, tenant_id: tenantId },
      data: { is_active: false, updated_at: new Date() },
    });
  }

  // ===================== INVOICES =====================

  // R21-02: POST /financial/invoices. buildInvoiceCreateData validates the student
  // is in-tenant, derives academic_year_id, and anchors total/balance on `amount`.
  async createInvoice(
    tenantId: string,
    userId: string,
    data: Record<string, unknown>,
  ) {
    return createFinancialInvoiceSerialized(
      this.prisma,
      tenantId,
      userId,
      data,
    );
  }

  async findAllInvoices(
    tenantId: string,
    query: Record<string, unknown>,
    // When the caller is a parent/student (not staff), restrict the result to
    // the linked children — otherwise omitting studentId would expose EVERY
    // student's invoices in the tenant.
    parentScopeUserId?: string,
  ) {
    const where: Prisma.invoicesWhereInput = {
      tenant_id: tenantId,
      deleted_at: null,
    };
    if (query.studentId) where.student_id = query.studentId;
    if (query.status) where.status = query.status;
    if (parentScopeUserId) {
      const childIds = await childStudentIds(
        this.prisma,
        tenantId,
        parentScopeUserId,
      );
      // Intersect with any requested studentId; fail closed if none linked.
      if (query.studentId) {
        if (!childIds.includes(query.studentId as string)) return [];
      } else {
        where.student_id = { in: childIds };
      }
    }
    const rows = await this.prisma.invoices.findMany({
      where,
      take: 100,
      orderBy: { created_at: 'desc' },
      include: {
        students: { select: STUDENT_IDENTITY_SELECT },
        invoiceItems: true,
      },
    });
    return withRecomputedBalances(rows); // R77: stale `balance` DEFAULT → outstanding
  }

  async findOneInvoice(
    tenantId: string,
    id: string,
    parentScopeUserId?: string,
  ) {
    const invoice = await this.prisma.invoices.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
      include: {
        students: { select: STUDENT_IDENTITY_SELECT },
        invoiceItems: true,
      },
    });
    // R49-01: a parent/student caller may only read an invoice for their OWN child;
    // else return null (same as not-found, so no existence oracle / cross-family leak).
    if (parentScopeUserId) {
      if (!invoice) return null;
      const childIds = await childStudentIds(
        this.prisma,
        tenantId,
        parentScopeUserId,
      );
      if (!invoice.student_id || !childIds.includes(invoice.student_id)) {
        return null;
      }
    }
    return invoice ? withRecomputedBalance(invoice) : null;
  }

  async updateInvoice(
    tenantId: string,
    id: string,
    data: Record<string, unknown>,
  ) {
    // R18-03: the paid amount maps to the real `amount_paid` column (Decimal),
    // not the non-existent `paid_amount`; the helper also recomputes status.
    return updateInvoiceWithPaidCas(this.prisma, tenantId, id, data);
  }
}
