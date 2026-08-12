import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { Prisma } from '@prisma/client';

export type { InvoiceItemDto } from './dto/create-invoice.dto';

import { CreateInvoiceWithItemsDto } from './dto/create-invoice.dto';
import { InvoicesQueryService } from './invoices-query.service';
import { InvoicesAnalyticsService } from './invoices-analytics.service';
import { deriveInvoiceTotals } from './invoice-totals';
import {
  findExistingFinanceInvoice,
  assertInvoiceFksInTenant,
} from './invoice-idempotency.helper';
import { updateInvoice } from './invoice-update.helper';
import { validateInvoiceCreate } from './invoice-create.guard';
import { deriveInvoiceBalance } from '../financial/invoice-balance.helper';
import { resolveTenantCurrency } from '../financial/financial-currency.helper';

@Injectable()
export class InvoicesService {
  constructor(
    private prisma: PrismaService,
    private queryService: InvoicesQueryService,
    private analyticsService: InvoicesAnalyticsService,
  ) {}

  async create(userId: string, data: CreateInvoiceWithItemsDto) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      throw new DomainException(
        ErrorCode.TENANT_NOT_FOUND,
        'User does not have a tenant assigned',
      );
    }

    const {
      items,
      academic_year_id,
      student_id,
      client_request_id,
      ...invoiceData
    } = data;

    // R9-07: student_id must belong to caller tenant BEFORE create — the FK accepts
    // ANY tenant's student (DB role bypasses RLS), leaking PII. Excludes soft-deleted.
    const student = await this.prisma.students.findFirst({
      where: { id: student_id, tenant_id: user.tenant_id, deleted_at: null },
      select: { id: true },
    });
    if (!student) {
      throw new DomainException(
        ErrorCode.STUDENT_NOT_FOUND,
        'Student not found in your tenant',
      );
    }

    // A supplied line dimension must agree with amount; otherwise the rendered
    // quantity × unit price differs from the amount the invoice actually bills.
    validateInvoiceCreate(items, invoiceData.status);

    // R6-19: derive money fields from line items; never trust client totals verbatim.
    const { subtotal, discount_amount, total_amount } = deriveInvoiceTotals(
      items,
      invoiceData.subtotal,
      invoiceData.discount_amount,
      invoiceData.total_amount,
    );

    // client-FK-on-write: academic_year_id / term_id must be in-tenant. See helper.
    await assertInvoiceFksInTenant(
      this.prisma,
      user.tenant_id,
      academic_year_id,
      invoiceData.term_id,
      items,
    );
    const currency = await resolveTenantCurrency(this.prisma, user.tenant_id);

    // R72-13: idempotency BEFORE create — the portal mints a fresh invoice_number
    // each submit so the unique never collides on replay (double-bill). See helper.
    const dueDate = new Date(invoiceData.due_date);
    const existing = await findExistingFinanceInvoice(
      this.prisma,
      user.tenant_id,
      {
        clientRequestId: client_request_id,
        studentId: student_id,
        totalAmount: total_amount,
        dueDate,
      },
    );
    if (existing) return existing;

    return this.prisma.invoices.create({
      data: {
        // Stamp the client key as the row PK (durable replay backstop).
        ...(client_request_id ? { id: client_request_id } : {}),
        ...invoiceData,
        subtotal,
        discount_amount,
        total_amount,
        // The KES column default otherwise mislabels every non-Kenyan tenant's bill.
        currency,
        // The live balance column is not generated: omitting this writes NULL,
        // which makes fee-reminder reads silently skip a genuinely owing family.
        balance: deriveInvoiceBalance(total_amount),
        issue_date: new Date(invoiceData.issue_date),
        due_date: dueDate,
        academic_year_id,
        student_id,
        created_by: userId,
        tenant_id: user.tenant_id,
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
      include: { invoiceItems: true },
    });
  }

  update(
    userId: string,
    id: string,
    data: Prisma.invoicesUncheckedUpdateInput,
  ) {
    return updateInvoice(this.prisma, userId, id, data);
  }

  // ── Delegated to InvoicesQueryService ──

  findAll(
    userId: string,
    studentId?: string,
    status?: string,
    filters?: { startDate?: string; endDate?: string; termId?: string },
    pagination?: { limit: number; after?: string },
  ) {
    return this.queryService.findAll(
      userId,
      studentId,
      status,
      filters,
      pagination,
    );
  }

  findOne(userId: string, id: string) {
    return this.queryService.findOne(userId, id);
  }

  findRecent(userId: string, limit: number) {
    return this.queryService.findRecent(userId, limit);
  }

  findUnpaid(userId: string) {
    return this.queryService.findUnpaid(userId);
  }

  findUnpaidByStudent(userId: string, studentId: string) {
    return this.queryService.findUnpaidByStudent(userId, studentId);
  }

  getStats(userId: string) {
    return this.queryService.getStats(userId);
  }

  getSummaryStats(userId: string) {
    return this.analyticsService.getSummaryStats(userId);
  }

  getReportByTerm(userId: string, termId: string) {
    return this.analyticsService.getReportByTerm(userId, termId);
  }

  getCollectionByGrade(userId: string) {
    return this.analyticsService.getCollectionByGrade(userId);
  }

  /** Unbounded tenant+student-scoped sum of invoice totals (R62 — see analytics). */
  sumTotalForStudent(userId: string, studentId: string) {
    return this.analyticsService.sumTotalForStudent(userId, studentId);
  }
}
