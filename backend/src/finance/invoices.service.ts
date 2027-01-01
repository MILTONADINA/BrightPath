import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

export type { InvoiceItemDto } from './dto/create-invoice.dto';

import { CreateInvoiceWithItemsDto } from './dto/create-invoice.dto';
import { InvoicesQueryService } from './invoices-query.service';
import { InvoicesAnalyticsService } from './invoices-analytics.service';
import { updateInvoice } from './invoice-update.helper';
import {
  createFinanceInvoiceSerialized,
  type InvoiceCreateContext,
} from './invoice-create-serialized.helper';
import type { InvoiceStatsScope } from './invoice-stats.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { TermReportPageRequest } from './term-financial-report.helper';

@Injectable()
export class InvoicesService {
  constructor(
    private prisma: PrismaService,
    private queryService: InvoicesQueryService,
    private analyticsService: InvoicesAnalyticsService,
  ) {}

  async create(
    userId: string,
    data: CreateInvoiceWithItemsDto,
    context?: InvoiceCreateContext,
  ) {
    return createFinanceInvoiceSerialized(this.prisma, userId, data, context);
  }

  update(
    userId: string,
    id: string,
    data: Prisma.invoicesUncheckedUpdateInput,
    actorScope?: ActorOrganizationScope,
  ) {
    return updateInvoice(this.prisma, userId, id, data, actorScope);
  }

  // ── Delegated to InvoicesQueryService ──

  findAll(
    userId: string,
    studentId?: string,
    status?: string,
    filters?: { startDate?: string; endDate?: string; termId?: string },
    pagination?: { limit: number; after?: string },
    actorScope?: ActorOrganizationScope,
  ) {
    return this.queryService.findAll(
      userId,
      studentId,
      status,
      filters,
      pagination,
      actorScope,
    );
  }

  findOne(userId: string, id: string, actorScope?: ActorOrganizationScope) {
    return this.queryService.findOne(userId, id, actorScope);
  }

  findRecent(
    userId: string,
    limit: number,
    actorScope?: ActorOrganizationScope,
  ) {
    return this.queryService.findRecent(userId, limit, actorScope);
  }

  findUnpaid(
    userId: string,
    actorScope?: ActorOrganizationScope,
    pagination?: { limit: number; after?: string },
  ) {
    return this.queryService.findUnpaid(userId, actorScope, pagination);
  }

  findUnpaidByStudent(
    userId: string,
    studentId: string,
    actorScope?: ActorOrganizationScope,
    page?: { limit?: number; after?: string },
  ) {
    return this.queryService.findUnpaidByStudent(
      userId,
      studentId,
      actorScope,
      page,
    );
  }

  getStats(
    userId: string,
    scope: InvoiceStatsScope = {},
    actorScope?: ActorOrganizationScope,
  ) {
    return this.queryService.getStats(userId, scope, actorScope);
  }

  getSummaryStats(userId: string, actorScope?: ActorOrganizationScope) {
    return this.analyticsService.getSummaryStats(userId, actorScope);
  }

  getReportByTerm(
    userId: string,
    termId: string,
    actorScope?: ActorOrganizationScope,
    request?: TermReportPageRequest,
  ) {
    return this.analyticsService.getReportByTerm(
      userId,
      termId,
      actorScope,
      request,
    );
  }

  getCollectionByGrade(userId: string, actorScope?: ActorOrganizationScope) {
    return this.analyticsService.getCollectionByGrade(userId, actorScope);
  }

  /** Unbounded tenant+student-scoped sum of invoice totals (R62 — see analytics). */
  sumTotalForStudent(userId: string, studentId: string) {
    return this.analyticsService.sumTotalForStudent(userId, studentId);
  }
}
