import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { invoiceStatusForPaid } from './invoice-status';

@Injectable()
export class ReconciliationCreditService {
  constructor(private prisma: PrismaService) {}

  async createCreditNote(
    data: {
      tenantId: string;
      studentId: string;
      amount: number;
      currency: string;
      reason?: string;
      refundId?: string;
      notes?: string;
      expiresAt?: Date;
    },
    // Join the caller's transaction when provided so an auto-created
    // overpayment credit note is atomic with the payment that triggered it.
    tx?: Prisma.TransactionClient,
  ) {
    return (tx ?? this.prisma).credit_notes.create({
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
    const amt = Math.round(Number(amount) * 100) / 100;
    return this.prisma.$transaction(async (tx) => {
      // R9-15: validate the target invoice exists in the caller's tenant
      // BEFORE consuming any credit. Without this, an invalid/cross-tenant
      // invoiceId would decrement the credit note and write a dangling
      // application row while no invoice ever receives the credit — silent
      // ledger destruction. Fail closed with 404 instead.
      const invoice = await tx.invoices.findFirst({
        where: { id: invoiceId, tenant_id: tenantId },
        select: { amount_paid: true, total_amount: true },
      });
      if (!invoice) {
        throw new NotFoundException(`Invoice ${invoiceId} not found`);
      }

      // Atomic conditional decrement: only succeeds if the note is active and
      // still has >= amt remaining. Two concurrent applications cannot both
      // pass (the second sees the already-decremented balance) — closes the
      // read-check-write TOCTOU double-spend.
      const dec = await tx.credit_notes.updateMany({
        where: {
          id: creditNoteId,
          tenant_id: tenantId,
          status: 'active',
          remaining_balance: { gte: amt },
        },
        data: { remaining_balance: { decrement: amt }, updated_at: new Date() },
      });
      if (dec.count === 0) {
        const existing = await tx.credit_notes.findFirst({
          where: { id: creditNoteId, tenant_id: tenantId },
          select: { remaining_balance: true, status: true },
        });
        if (!existing || existing.status !== 'active') {
          throw new NotFoundException(`Credit note ${creditNoteId} not found`);
        }
        throw new NotFoundException(
          `Insufficient credit note balance: requested ${amt}, available ${Number(existing.remaining_balance)}`,
        );
      }

      const after = await tx.credit_notes.findFirst({
        where: { id: creditNoteId, tenant_id: tenantId },
        select: { remaining_balance: true },
      });
      const newBalance =
        Math.round((Number(after?.remaining_balance) || 0) * 100) / 100;
      if (newBalance <= 0) {
        await tx.credit_notes.updateMany({
          where: { id: creditNoteId, tenant_id: tenantId },
          data: { status: 'used', updated_at: new Date() },
        });
      }

      await tx.credit_note_applications.create({
        data: {
          // R9-13 sibling: credit_note_applications also carries a tenant_id
          // column + index for scoping — stamp it instead of leaving it NULL.
          tenant_id: tenantId,
          credit_note_id: creditNoteId,
          invoice_id: invoiceId,
          amount_applied: amt,
        },
      });

      const totalPaid =
        Math.round(((Number(invoice.amount_paid) || 0) + amt) * 100) / 100;
      const totalAmount =
        Math.round((Number(invoice.total_amount) || 0) * 100) / 100;
      const status = invoiceStatusForPaid(totalPaid, totalAmount);
      // Atomic, tenant-scoped increment (no lost update).
      await tx.invoices.updateMany({
        where: { id: invoiceId, tenant_id: tenantId },
        data: {
          amount_paid: { increment: amt },
          status,
          updated_at: new Date(),
        },
      });

      return {
        success: true,
        newBalance,
        creditNoteStatus: newBalance <= 0 ? 'used' : 'active',
      };
    });
  }
}
