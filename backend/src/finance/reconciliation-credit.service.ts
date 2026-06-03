import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ReconciliationCreditService {
  constructor(private prisma: PrismaService) {}

  async createCreditNote(data: {
    tenantId: string;
    studentId: string;
    amount: number;
    currency: string;
    reason?: string;
    refundId?: string;
    notes?: string;
    expiresAt?: Date;
  }) {
    return this.prisma.credit_notes.create({
      data: {
        tenant_id: data.tenantId,
        student_id: data.studentId,
        amount: data.amount,
        currency: data.currency,
        remaining_balance: data.amount,
        reason: data.reason,
        notes: data.notes,
        refund_id: data.refundId,
        status: 'active',
        expires_at: data.expiresAt,
      },
    });
  }

  async getCreditNotes(studentId: string, tenantId: string) {
    return this.prisma.credit_notes.findMany({
      where: {
        student_id: studentId,
        tenant_id: tenantId,
        status: 'active',
        remaining_balance: { gt: 0 },
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async applyCreditNote(
    creditNoteId: string,
    invoiceId: string,
    amount: number,
    tenantId: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const creditNote = await tx.credit_notes.findFirst({
        where: { id: creditNoteId, tenant_id: tenantId, status: 'active' },
      });
      if (!creditNote) {
        throw new NotFoundException(`Credit note ${creditNoteId} not found`);
      }

      const remaining = Number(creditNote.remaining_balance);
      if (amount > remaining) {
        throw new NotFoundException(
          `Insufficient credit note balance: requested ${amount}, available ${remaining}`,
        );
      }

      const newBalance = remaining - amount;

      await tx.credit_notes.update({
        where: { id: creditNoteId },
        data: {
          remaining_balance: newBalance,
          status: newBalance <= 0 ? 'used' : 'active',
          updated_at: new Date(),
        },
      });

      await tx.credit_note_applications.create({
        data: {
          credit_note_id: creditNoteId,
          invoice_id: invoiceId,
          amount_applied: amount,
        },
      });

      const invoice = await tx.invoices.findFirst({
        where: { id: invoiceId, tenant_id: tenantId },
      });
      if (invoice) {
        const totalPaid = (Number(invoice.amount_paid) || 0) + amount;
        const totalAmount = Number(invoice.total_amount);
        const status =
          Math.abs(totalPaid - totalAmount) < 0.01 ? 'paid' : 'partially_paid';

        await tx.invoices.update({
          where: { id: invoiceId },
          data: { amount_paid: totalPaid, status, updated_at: new Date() },
        });
      }

      return {
        success: true,
        newBalance,
        creditNoteStatus: newBalance <= 0 ? 'used' : 'active',
      };
    });
  }
}
