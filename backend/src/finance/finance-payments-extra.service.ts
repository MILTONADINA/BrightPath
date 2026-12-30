import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePendingPaymentDto } from './dto/create-pending-payment.dto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { createOrReplayPendingPayment } from './pending-payment-create.helper';
import {
  findDuplicatePayment,
  readInvoiceReceipts,
  readUnreconciledInvoices,
} from './finance-payments-extra-read.helper';
import { financeForbidden } from './finance-refusal';

/**
 * Reconciliation / receipt / pending-payment reads + the pending-payment
 * create, split out so payments-query.service stays within its line budget.
 * Tenant is resolved from the caller, never trusted from the request.
 */
@Injectable()
export class FinancePaymentsExtraService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /** Find an existing payment with the same external reference (dup guard). */
  async findDuplicate(
    userId: string,
    transactionId: string,
    paymentMethod?: string,
    actorScope?: ActorOrganizationScope,
  ) {
    const t = await this.tenant(userId);
    if (!t || !transactionId) return null;
    return findDuplicatePayment(
      this.prisma,
      t,
      transactionId,
      paymentMethod,
      actorScope,
    );
  }

  /** Completed payments (receipts) recorded against an invoice. */
  async findReceiptsByInvoice(
    userId: string,
    invoiceId: string,
    actorScope?: ActorOrganizationScope,
  ) {
    const t = await this.tenant(userId);
    if (!t) throw financeForbidden('No tenant context');
    return readInvoiceReceipts(this.prisma, t, invoiceId, actorScope);
  }

  /** Parent/student receipt list bound to the relationship-guarded student. */
  async findReceiptsByStudentInvoice(
    userId: string,
    studentId: string,
    invoiceId: string,
    actorScope?: ActorOrganizationScope,
  ) {
    const t = await this.tenant(userId);
    if (!t) throw financeForbidden('No tenant context');
    return readInvoiceReceipts(
      this.prisma,
      t,
      invoiceId,
      actorScope,
      studentId,
    );
  }

  /** Invoices that have at least one not-yet-completed payment. */
  async findUnreconciledInvoices(
    userId: string,
    actorScope?: ActorOrganizationScope,
  ) {
    const t = await this.tenant(userId);
    if (!t) throw financeForbidden('No tenant context');
    return readUnreconciledInvoices(this.prisma, t, actorScope);
  }

  /** Create (idempotently) a pending payment for an online payment intent. */
  async createPending(
    userId: string,
    dto: CreatePendingPaymentDto,
    actorScope?: ActorOrganizationScope,
  ) {
    const t = await this.tenant(userId);
    if (!t) throw financeForbidden('No tenant context');

    return createOrReplayPendingPayment(this.prisma, t, dto, actorScope);
  }
}
