import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

export type { InvoiceItemDto } from './dto/create-invoice.dto';

import { CreateInvoiceWithItemsDto } from './dto/create-invoice.dto';
import { InvoicesQueryService } from './invoices-query.service';
import { InvoicesAnalyticsService } from './invoices-analytics.service';
import { updateInvoice } from './invoice-update.helper';
import { createFinanceInvoiceSerialized } from './invoice-create-serialized.helper';
import type { InvoiceStatsScope } from './invoice-stats.helper';

@Injectable()
export class InvoicesService {
  constructor(
    private prisma: PrismaService,
    private queryService: InvoicesQueryService,
    private analyticsService: InvoicesAnalyticsService,
  ) {}

  async create(userId: string, data: CreateInvoiceWithItemsDto) {
    return createFinanceInvoiceSerialized(this.prisma, userId, data);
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

  getStats(userId: string, scope: InvoiceStatsScope = {}) {
    return this.queryService.getStats(userId, scope);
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
