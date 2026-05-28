import { Injectable } from '@nestjs/common';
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
      where: { tenant_id: tenantId, status: { not: 'completed' } },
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
