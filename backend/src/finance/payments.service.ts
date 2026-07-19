import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PaymentsQueryService } from './payments-query.service';
import { PaymentsPlansService } from './payments-plans.service';
import { PaymentInstallmentsService } from './payment-installments.service';
import { PaymentsWriteService } from './payments-write.service';
import { sumCompletedPaymentsForStudent } from './payments-summary.util';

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

  create(userId: string, data: Prisma.paymentsUncheckedCreateInput) {
    return this.write.create(userId, data);
  }

  reconcile(userId: string, paymentId: string, receiptNumber: string) {
    return this.write.reconcile(userId, paymentId, receiptNumber);
  }

  // Delegated query methods
  findAll(
    userId: string,
    studentId?: string,
    status?: string,
    method?: string,
    startDate?: string,
    endDate?: string,
  ) {
    return this.query.findAll(
      userId,
      studentId,
      status,
      method,
      startDate,
      endDate,
    );
  }
  findOne(userId: string, id: string) {
    return this.query.findOne(userId, id);
  }
  findByInvoice(userId: string, invoiceId: string) {
    return this.query.findByInvoice(userId, invoiceId);
  }
  findPaymentPlans(userId: string, studentId?: string) {
    return this.plans.findPlans(userId, studentId);
  }
  findDetailedPaymentPlans(userId: string) {
    return this.installments.findDetailedPlans(userId);
  }
  markInstallmentPaid(userId: string, planId: string, installmentId: string) {
    return this.installments.markInstallmentPaid(userId, planId, installmentId);
  }
  findByInvoiceIds(
    userId: string,
    invoiceIds: string[],
    userRoles: string[] = [],
  ) {
    return this.query.findByInvoiceIds(userId, invoiceIds, userRoles);
  }
  update(
    userId: string,
    id: string,
    data: Prisma.paymentsUncheckedUpdateInput,
  ) {
    return this.query.update(userId, id, data);
  }
  findRecent(userId: string, limit: number) {
    return this.query.findRecent(userId, limit);
  }
  findUnmatched(userId: string) {
    return this.query.findUnmatched(userId);
  }
  getPaymentsByMethod(userId: string, startDate?: string, endDate?: string) {
    return this.query.getPaymentsByMethod(userId, startDate, endDate);
  }
  verifyReceiptUniqueness(receiptNumber: string, tenantId: string) {
    return this.query.verifyReceiptUniqueness(receiptNumber, tenantId);
  }
  createPaymentPlan(
    tenantId: string,
    data: Parameters<PaymentsPlansService['createPaymentPlan']>[1],
  ) {
    return this.plans.createPaymentPlan(tenantId, data);
  }
}
