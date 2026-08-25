import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  paymentsByMethod,
  verifyReceiptUniqueness,
} from './payments-aggregates.util';
import { applyPaymentUpdate } from './payment-recredit';
import { normalizePaymentDateFieldForWrite } from './payment-date-guard';
import type { PaymentsQueryDto } from './dto/payments-query.dto';
import { findPaymentsList } from './payments-list-page.helper';
import {
  findUnmatchedPaymentCandidates,
  type ReconciliationPageRequest,
} from './reconciliation-candidates-page.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  findPaymentsByInvoice,
  findPaymentsByInvoiceIds,
  findRecentPayments,
  findScopedPayment,
} from './payments-scoped-read.helper';

@Injectable()
export class PaymentsQueryService {
  constructor(private prisma: PrismaService) {}
  async findAll(
    userId: string,
    studentId?: string,
    status?: string,
    method?: string,
    startDate?: string,
    endDate?: string,
    pagination?: { limit: number; after?: string },
    actorScope?: ActorOrganizationScope,
  ) {
    const query: PaymentsQueryDto = {
      student_id: studentId,
      status,
      method,
      start_date: startDate,
      end_date: endDate,
      limit: pagination?.limit,
      after: pagination?.after,
    };
    return findPaymentsList(
      this.prisma,
      userId,
      query,
      !!pagination,
      actorScope,
    );
  }

  /** Payments recorded against one invoice. */
  async findByInvoice(
    userId: string,
    invoiceId: string,
    actorScope?: ActorOrganizationScope,
  ) {
    return findPaymentsByInvoice(this.prisma, userId, invoiceId, actorScope);
  }

  /** Payments across a set of invoice ids (reconciliation / fee summaries). */
  async findByInvoiceIds(
    userId: string,
    invoiceIds: string[],
    userRoles: string[] = [],
    actorScope?: ActorOrganizationScope,
  ) {
    return findPaymentsByInvoiceIds(
      this.prisma,
      userId,
      invoiceIds,
      userRoles,
      actorScope,
    );
  }

  async findOne(
    userId: string,
    id: string,
    actorScope?: ActorOrganizationScope,
  ) {
    return findScopedPayment(this.prisma, userId, id, actorScope);
  }

  async update(
    userId: string,
    id: string,
    data: Prisma.paymentsUncheckedUpdateInput,
    actorScope?: ActorOrganizationScope,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id)
      throw new ForbiddenException('User does not have a tenant assigned');
    const tenantId = user.tenant_id;
    await normalizePaymentDateFieldForWrite(this.prisma, tenantId, data);
    // R6-20: re-credit linked invoice on amount/status/invoice_id change.
    return this.prisma.$transaction((tx) =>
      applyPaymentUpdate(tx, tenantId, id, data, undefined, actorScope),
    );
  }

  async findRecent(
    userId: string,
    limit: number,
    actorScope?: ActorOrganizationScope,
  ) {
    return findRecentPayments(this.prisma, userId, limit, actorScope);
  }

  findUnmatched(
    userId: string,
    pagination?: ReconciliationPageRequest,
    actorScope?: ActorOrganizationScope,
  ) {
    return findUnmatchedPaymentCandidates(
      this.prisma,
      userId,
      pagination,
      actorScope,
    );
  }

  getPaymentsByMethod(
    userId: string,
    startDate?: string,
    endDate?: string,
    actorScope?: ActorOrganizationScope,
  ) {
    return paymentsByMethod(
      this.prisma,
      userId,
      startDate,
      endDate,
      actorScope,
    );
  }

  verifyReceiptUniqueness(receipt: string, tenantId: string): Promise<boolean> {
    return verifyReceiptUniqueness(this.prisma, receipt, tenantId);
  }
}
