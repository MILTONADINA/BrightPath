import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ReconciliationMatchingService } from './reconciliation-matching.service';
import { ReconciliationCreditService } from './reconciliation-credit.service';
import { ReconciliationEngineService } from './reconciliation-engine.service';

@Injectable()
export class ReconciliationService {
  constructor(
    private prisma: PrismaService,
    private matching: ReconciliationMatchingService,
    private credit: ReconciliationCreditService,
    private engine: ReconciliationEngineService,
  ) {}

  async reconcilePayment(paymentId: string, tenantId: string) {
    return this.engine.reconcilePayment(paymentId, tenantId);
  }

  async applyPaymentToInvoice(
    paymentId: string,
    invoiceId: string,
    amount: number,
    tenantId: string,
  ): Promise<void> {
    return this.matching.applyPaymentToInvoice(
      paymentId,
      invoiceId,
      amount,
      tenantId,
    );
  }

  /**
   * Match a payment to an invoice using the payment's full amount. Tenant is
   * resolved from the caller (userId → profiles.tenant_id), not the request.
   */
  async matchPaymentToInvoice(
    userId: string,
    paymentId: string,
    invoiceId: string,
  ): Promise<void> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    const tenantId = u?.tenant_id;
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const payment = await this.prisma.payments.findFirst({
      where: { id: paymentId, tenant_id: tenantId },
      select: { amount: true },
    });
    if (!payment) throw new NotFoundException('Payment not found');
    return this.applyPaymentToInvoice(
      paymentId,
      invoiceId,
      Number(payment.amount),
      tenantId,
    );
  }

  async createCreditNote(
    data: Parameters<ReconciliationCreditService['createCreditNote']>[0],
  ) {
    return this.credit.createCreditNote(data);
  }

  async getCreditNotes(studentId: string, tenantId: string) {
    return this.credit.getCreditNotes(studentId, tenantId);
  }

  async applyCreditNote(
    creditNoteId: string,
    invoiceId: string,
    amount: number,
    tenantId: string,
  ) {
    return this.credit.applyCreditNote(
      creditNoteId,
      invoiceId,
      amount,
      tenantId,
    );
  }

  async getHistory(tenantId: string, limit: number) {
    return this.matching.getHistory(tenantId, limit);
  }

  async autoMatchAll(tenantId: string) {
    if (!tenantId) return { matched: 0, unmatched: 0, errors: [] };

    const payments = await this.prisma.payments.findMany({
      where: {
        tenant_id: tenantId,
        status: { not: 'completed' },
        deleted_at: null,
      },
      select: { id: true },
      take: 500,
    });

    let matchedCount = 0;
    const errors: string[] = [];

    for (const p of payments) {
      try {
        const result = await this.engine.reconcilePayment(p.id, tenantId);
        if (['matched', 'partial', 'overpayment'].includes(result.status)) {
          matchedCount++;
        }
      } catch (e: unknown) {
        const message = e instanceof Error ? e.message : 'Unknown error';
        errors.push(`Payment ${p.id}: ${message}`);
      }
    }

    return {
      matched: matchedCount,
      unmatched: payments.length - matchedCount,
      errors,
    };
  }
}
