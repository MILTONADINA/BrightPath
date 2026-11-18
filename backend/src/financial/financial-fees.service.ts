import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { updateInvoiceWithPaidCas } from './invoice-update.helper';
import { createFinancialInvoiceSerialized } from './invoice-create.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  createLegacyFeeStructure,
  deleteLegacyFeeStructure,
  listLegacyFeeStructures,
  updateLegacyFeeStructure,
} from './financial-fee-structure-ops.helper';
import {
  readLegacyInvoiceById,
  readLegacyInvoicePage,
} from './financial-ledger-read.helper';
import {
  payerInvoiceView,
  withPayerItemRefusals,
} from './financial-child-scope.helper';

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
    const page = await readLegacyInvoicePage(
      this.prisma,
      tenantId,
      query,
      parentScopeUserId,
      scope,
    );
    // FR-021 / US-21.9: staff or flag OFF -> view is null, page unchanged.
    const view = await payerInvoiceView(
      this.prisma,
      tenantId,
      parentScopeUserId,
      scope,
      page.data.map((r) => r.id),
    );
    return withPayerItemRefusals(page, view);
  }

  async findOneInvoice(
    tenantId: string,
    id: string,
    parentScopeUserId?: string,
    scope?: ActorOrganizationScope,
  ) {
    return readLegacyInvoiceById(
      this.prisma,
      tenantId,
      id,
      parentScopeUserId,
      scope,
    );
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
