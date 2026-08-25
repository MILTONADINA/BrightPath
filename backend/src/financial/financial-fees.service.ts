import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { updateInvoiceWithPaidCas } from './invoice-update.helper';
import { createFinancialInvoiceSerialized } from './invoice-create.helper';
import { childStudentIds } from './financial-child-scope.helper';
import {
  withRecomputedBalance,
  withRecomputedBalances,
} from './invoice-balance.helper';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { Prisma } from '@prisma/client';
import { invoiceStatusFilter } from '../finance/invoice-status-filter.util';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  createLegacyFeeStructure,
  deleteLegacyFeeStructure,
  listLegacyFeeStructures,
  updateLegacyFeeStructure,
} from './financial-fee-structure-ops.helper';
import { invoiceOrganizationWhere } from '../finance/finance-organization-scope.helper';

@Injectable()
export class FinancialFeesService {
  constructor(private readonly prisma: PrismaService) {}

  // ===================== FEE STRUCTURES =====================

  async createFeeStructure(
    tenantId: string,
    data: Record<string, unknown>,
    scope?: ActorOrganizationScope,
  ) {
    return createLegacyFeeStructure(this.prisma, tenantId, data, scope);
  }

  async findAllFeeStructures(tenantId: string, scope?: ActorOrganizationScope) {
    return listLegacyFeeStructures(this.prisma, tenantId, scope);
  }

  async updateFeeStructure(
    tenantId: string,
    id: string,
    data: Record<string, unknown>,
    scope?: ActorOrganizationScope,
  ) {
    return updateLegacyFeeStructure(this.prisma, tenantId, id, data, scope);
  }

  async deleteFeeStructure(
    tenantId: string,
    id: string,
    scope?: ActorOrganizationScope,
  ) {
    return deleteLegacyFeeStructure(this.prisma, tenantId, id, scope);
  }

  // ===================== INVOICES =====================

  // R21-02: POST /financial/invoices. buildInvoiceCreateData validates the student
  // is in-tenant, derives academic_year_id, and anchors total/balance on `amount`.
  async createInvoice(
    tenantId: string,
    userId: string,
    data: Record<string, unknown>,
    scope?: ActorOrganizationScope,
  ) {
    return createFinancialInvoiceSerialized(
      this.prisma,
      tenantId,
      userId,
      data,
      scope,
    );
  }

  async findAllInvoices(
    tenantId: string,
    query: Record<string, unknown>,
    // When the caller is a parent/student (not staff), restrict the result to
    // the linked children — otherwise omitting studentId would expose EVERY
    // student's invoices in the tenant.
    parentScopeUserId?: string,
    scope?: ActorOrganizationScope,
  ) {
    const where: Prisma.invoicesWhereInput = {
      tenant_id: tenantId,
      deleted_at: null,
      ...invoiceOrganizationWhere(scope),
    };
    if (query.studentId) where.student_id = query.studentId;
    if (typeof query.status === 'string' && query.status) {
      where.status = invoiceStatusFilter(query.status);
    }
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
    scope?: ActorOrganizationScope,
  ) {
    const invoice = await this.prisma.invoices.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        deleted_at: null,
        ...invoiceOrganizationWhere(scope),
      },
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
    scope?: ActorOrganizationScope,
  ) {
    // R18-03: the paid amount maps to the real `amount_paid` column (Decimal),
    // not the non-existent `paid_amount`; the helper also recomputes status.
    return updateInvoiceWithPaidCas(this.prisma, tenantId, id, data, scope);
  }
}
