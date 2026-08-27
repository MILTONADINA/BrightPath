import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PaymentsQueryService } from './payments-query.service';
import { PaymentsPlansService } from './payments-plans.service';
import { PaymentInstallmentsService } from './payment-installments.service';
import { PaymentsWriteService } from './payments-write.service';
import { sumCompletedPaymentsForStudent } from './payments-summary.util';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

@Injectable()
export class PaymentsService {
  constructor(
    private prisma: PrismaService,
    private query: PaymentsQueryService,
    private plans: PaymentsPlansService,
    private installments: PaymentInstallmentsService,
    private write: PaymentsWriteService,
  ) {}

  /** Unbounded sum of a student's completed payments (settled money only). */
  sumCompletedForStudent(userId: string, studentId: string) {
    return sumCompletedPaymentsForStudent(this.prisma, userId, studentId);
  }

  create(
    userId: string,
    data: Prisma.paymentsUncheckedCreateInput,
    actorScope?: ActorOrganizationScope,
  ) {
    return this.write.create(userId, data, actorScope);
  }

  reconcile(
    userId: string,
    paymentId: string,
    receiptNumber: string,
    actorScope?: ActorOrganizationScope,
  ) {
    return this.write.reconcile(userId, paymentId, receiptNumber, actorScope);
  }

  // Delegated query methods
  findAll(
    userId: string,
    studentId?: string,
    status?: string,
    method?: string,
    startDate?: string,
    endDate?: string,
    pagination?: { limit: number; after?: string },
    actorScope?: ActorOrganizationScope,
  ) {
    return this.query.findAll(
      userId,
      studentId,
      status,
      method,
      startDate,
      endDate,
      pagination,
      actorScope,
    );
  }
  findOne(userId: string, id: string, actorScope?: ActorOrganizationScope) {
    return this.query.findOne(userId, id, actorScope);
  }
  findByInvoice(
    userId: string,
    invoiceId: string,
    actorScope?: ActorOrganizationScope,
  ) {
    return this.query.findByInvoice(userId, invoiceId, actorScope);
  }
  findPaymentPlans(
    userId: string,
    studentId?: string,
    actorScope?: ActorOrganizationScope,
  ) {
    return this.plans.findPlans(userId, studentId, actorScope);
  }
  findDetailedPaymentPlans(
    userId: string,
    actorScope?: ActorOrganizationScope,
    request?: { limit?: number; after?: string },
  ) {
    return request === undefined
      ? this.installments.findDetailedPlans(userId, actorScope)
      : this.installments.findDetailedPlans(userId, actorScope, request);
  }
  markInstallmentPaid(
    userId: string,
    planId: string,
    installmentId: string,
    actorScope?: ActorOrganizationScope,
  ) {
    return this.installments.markInstallmentPaid(
      userId,
      planId,
      installmentId,
      actorScope,
    );
  }
  findByInvoiceIds(
    userId: string,
    invoiceIds: string[],
    userRoles: string[] = [],
    actorScope?: ActorOrganizationScope,
  ) {
    return this.query.findByInvoiceIds(
      userId,
      invoiceIds,
      userRoles,
      actorScope,
    );
  }
  update(
    userId: string,
    id: string,
    data: Prisma.paymentsUncheckedUpdateInput,
    actorScope?: ActorOrganizationScope,
  ) {
    return this.query.update(userId, id, data, actorScope);
  }
  findRecent(
    userId: string,
    limit: number,
    actorScope?: ActorOrganizationScope,
  ) {
    return this.query.findRecent(userId, limit, actorScope);
  }
  findUnmatched(
    userId: string,
    pagination?: { limit: number; after?: string },
    actorScope?: ActorOrganizationScope,
  ) {
    return this.query.findUnmatched(userId, pagination, actorScope);
  }
  getPaymentsByMethod(
    userId: string,
    startDate?: string,
    endDate?: string,
    actorScope?: ActorOrganizationScope,
  ) {
    return this.query.getPaymentsByMethod(
      userId,
      startDate,
      endDate,
      actorScope,
    );
  }
  verifyReceiptUniqueness(receiptNumber: string, tenantId: string) {
    return this.query.verifyReceiptUniqueness(receiptNumber, tenantId);
  }
  createPaymentPlan(
    tenantId: string,
    data: Parameters<PaymentsPlansService['createPaymentPlan']>[1],
    actorScope?: ActorOrganizationScope,
  ) {
    return this.plans.createPaymentPlan(tenantId, data, actorScope);
  }
}
