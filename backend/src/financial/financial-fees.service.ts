import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { buildInvoiceUpdateData } from './invoice-update.helper';
import {
  buildInvoiceCreateData,
  findExistingInvoice,
} from './invoice-create.helper';
import { TERMINAL_CREDIT_STATUSES } from '../finance/invoice-status';
import { assertFeeStructureFksInTenant } from '../finance/fee-structure-fk-guard';
// prettier-ignore
import { findExistingFeeStructure, buildFeeStructureCreateData } from './fee-structure-dedup.helper';
import { childStudentIds } from './financial-child-scope.helper';
import { buildFeeStructureUpdateData } from './fee-structure-update.helper';
import { withRecomputedBalances } from './invoice-balance.helper';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { Prisma } from '@prisma/client';

@Injectable()
export class FinancialFeesService {
  constructor(private readonly prisma: PrismaService) {}

  // ============================================================================
  // FEE STRUCTURES
  // ============================================================================

  async createFeeStructure(tenantId: string, data: Record<string, unknown>) {
    // R43-01: validate the client academic_year_id/grade_level_id belong to the
    // caller's tenant before the write (the un-swept financial/ sibling of the
    // finance/ R41-03 guard); findAllFeeStructures eager-joins them (leak).
    await assertFeeStructureFksInTenant(this.prisma, tenantId, {
      academic_year_id: data.academic_year_id as string | undefined,
      grade_level_id: data.grade_level_id as string | undefined,
    });
    // R86-01: idempotency BEFORE the create — fee_structures has no natural
    // @@unique, so a retry/double-click/offline-replay would insert a second
    // identical fee line and double-bill every student. Dedup on the tenant-
    // scoped natural key (academic_year_id, name, category, grade_level_id).
    // prettier-ignore
    const existing = await findExistingFeeStructure(this.prisma, tenantId, data);
    if (existing) return existing;
    return this.prisma.fee_structures.create({
      data: buildFeeStructureCreateData(tenantId, data),
    });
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
    // R71-03: idempotency BEFORE the create — buildInvoiceCreateData mints a
    // fresh invoice_number each call so @@unique([tenant_id, invoice_number])
    // never collides on a retry/double-click/offline-replay; without this guard
    // a double-submit doubles the student's billed balance. Tenant-scoped on
    // both tiers (client key, else natural key) because the DB role bypasses RLS.
    const existing = await findExistingInvoice(this.prisma, tenantId, data);
    if (existing) return existing;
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
    // R49-01: a parent/student caller may only read an invoice for one of their
    // OWN children. The list endpoint already scopes this way; the single-fetch
    // did not, so a guessed invoice id leaked another family's financial record
    // + guardian PII (the students.profiles join). Return the same null as
    // not-found so this is not an existence oracle.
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
    // Defense-in-depth: the terminal-status filter in the WHERE makes the write
    // race-safe (the helper already rejects a terminal invoice, but a concurrent
    // cancel between the helper read and this write must not slip through).
    return this.prisma.invoices.updateMany({
      where: {
        id,
        tenant_id: tenantId,
        status: { notIn: TERMINAL_CREDIT_STATUSES },
      },
      data: updateData,
    });
  }
}
