import { Injectable, NotFoundException } from '@nestjs/common';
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
import { InvoicesQueryService } from './invoices-query.service';
import { InvoicesAnalyticsService } from './invoices-analytics.service';
import { deriveInvoiceTotals } from './invoice-totals';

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

    const { items, academic_year_id, student_id, ...invoiceData } = data;

    // R9-07: the client supplies student_id; tenant_id is stamped from the JWT.
    // Without a membership check a caller could invoice against ANOTHER tenant's
    // student (the FK only requires the row to exist in SOME tenant because the DB
    // role bypasses RLS), and getPdfData()/exportInvoices() then join that foreign
    // student's first/last name, admission number, full_name + email — a
    // cross-tenant PII leak. Validate the student belongs to the caller tenant
    // (and is not soft-deleted) BEFORE the create, mirroring assertStudentInTenant.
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

    // R6-19: total_amount is the anchor every downstream money check uses
    // (payments cap at total_amount - amount_paid; outstanding = total_amount -
    // amount_paid). Never trust the client's subtotal/discount/total verbatim —
    // derive them from the line items and reject a client total that disagrees,
    // otherwise the ledger and the printed invoice silently diverge.
    const { subtotal, discount_amount, total_amount } = deriveInvoiceTotals(
      items,
      invoiceData.subtotal,
      invoiceData.discount_amount,
      invoiceData.total_amount,
    );

    // client-FK-on-write: academic_year_id (REQUIRED NOT-NULL FK) and term_id
    // (optional FK) are client-supplied; the Prisma role bypasses RLS so a
    // tenant-A caller could reference a tenant-B academic_year/term. Validate
    // both belong to the caller tenant BEFORE the create.
    const academicYear = await this.prisma.academic_years.findFirst({
      where: { id: academic_year_id, tenant_id: user.tenant_id },
      select: { id: true },
    });
    if (!academicYear) {
      throw new NotFoundException('Academic year not found');
    }
    if (invoiceData.term_id) {
      const term = await this.prisma.terms.findFirst({
        where: { id: invoiceData.term_id, tenant_id: user.tenant_id },
        select: { id: true },
      });
      if (!term) {
        throw new NotFoundException('Term not found');
      }
    }

    return this.prisma.invoices.create({
      data: {
        ...invoiceData,
        subtotal,
        discount_amount,
        total_amount,
        issue_date: new Date(invoiceData.issue_date),
        due_date: new Date(invoiceData.due_date),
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
      include: {
        invoiceItems: true,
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
      throw new DomainException(
        ErrorCode.TENANT_NOT_FOUND,
        'User does not have a tenant assigned',
      );
    }

    return this.prisma.invoices.update({
      where: { id, tenant_id: user.tenant_id },
      data,
      include: { invoiceItems: true },
    });
  }

  // ── Delegated to InvoicesQueryService ──

  findAll(userId: string, studentId?: string, status?: string) {
    return this.queryService.findAll(userId, studentId, status);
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
