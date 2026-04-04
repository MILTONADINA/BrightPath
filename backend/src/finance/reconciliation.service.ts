import { Injectable, Logger, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

interface ReconciliationResult {
  payment_id: string;
  matched_invoices: string[];
  status: 'matched' | 'partial' | 'overpayment' | 'no_match' | 'flagged';
  confidence: number;
  notes: string;
}

interface InvoiceCandidate {
  id: string;
  total_amount: Prisma.Decimal;
  currency: string | null;
}

@Injectable()
export class ReconciliationService {
  private readonly logger = new Logger(ReconciliationService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Match a payment to invoices
   */
  async reconcilePayment(paymentId: string, tenantId: string): Promise<ReconciliationResult> {
    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payments.findFirst({
        where: { id: paymentId, tenant_id: tenantId },
      });

      if (!payment) {
        throw new NotFoundException(`Payment ${paymentId} not found`);
      }

      // Step 1: Find candidate invoices (scoped to transaction)
      const candidates = await this.findCandidateInvoicesTx(tx, payment);

      if (candidates.length === 0) {
        return {
          payment_id: payment.id,
          matched_invoices: [],
          status: 'no_match' as const,
          confidence: 0,
          notes: 'No matching invoices found for this student',
        };
      }

      const paymentAmount = Number(payment.amount);
      const paymentCurrency = payment.currency || 'USD';

      // Step 2: Exact amount match
      const exactMatch = candidates.find(
        (inv) =>
          Math.abs(Number(inv.total_amount) - paymentAmount) < 0.01 &&
          (inv.currency || 'USD') === paymentCurrency,
      );

      if (exactMatch) {
        await this.applyPaymentToInvoice(
          payment.id,
          exactMatch.id,
          paymentAmount,
          tenantId,
        );
        return {
          payment_id: payment.id,
          matched_invoices: [exactMatch.id],
          status: 'matched' as const,
          confidence: 100,
          notes: 'Exact amount match',
        };
      }

      // Step 3: Multiple invoice match (payment covers multiple invoices)
      const multiMatch = await this.tryMultipleInvoiceMatch(payment, candidates, tenantId);
      if (multiMatch) {
        return multiMatch;
      }

      // Step 4: Partial payment match
      const partialMatch = await this.tryPartialMatch(payment, candidates, tenantId);
      if (partialMatch) {
        return partialMatch;
      }

      // Step 5: Check for overpayment
      const smallestInvoice = candidates.reduce((min, inv) =>
        Number(inv.total_amount) < Number(min.total_amount) ? inv : min,
      );

      if (paymentAmount > Number(smallestInvoice.total_amount)) {
        const appliedAmount = Number(smallestInvoice.total_amount);
        await this.applyPaymentToInvoice(
          payment.id,
          smallestInvoice.id,
          appliedAmount,
          tenantId,
        );

        const remainingAmount = paymentAmount - appliedAmount;

        // Create a credit note for the overpayment amount
        let creditNoteId: string | null = null;
        if (payment.student_id && payment.tenant_id) {
          const creditNote = await this.createCreditNote({
            tenantId: payment.tenant_id,
            studentId: payment.student_id,
            amount: remainingAmount,
            currency: paymentCurrency,
            reason: `Overpayment on payment ${payment.id} against invoice ${smallestInvoice.id}`,
          });
          creditNoteId = creditNote.id;
          this.logger.log(
            `Credit note ${creditNote.id} created for overpayment: ${paymentCurrency} ${remainingAmount.toFixed(2)} ` +
            `for student ${payment.student_id} (payment ${payment.id}).`,
          );
        }

        return {
          payment_id: payment.id,
          matched_invoices: [smallestInvoice.id],
          status: 'overpayment' as const,
          confidence: 80,
          notes: `Overpayment of ${paymentCurrency} ${remainingAmount.toFixed(2)}. ` +
            (creditNoteId
              ? `Credit note ${creditNoteId} created automatically.`
              : `No student linked — manual credit note required.`),
        };
      }

      // Step 6: Flag for manual review
      return {
        payment_id: payment.id,
        matched_invoices: [],
        status: 'flagged' as const,
        confidence: 0,
        notes: 'Requires manual review - ambiguous match',
      };
    });
  }

  /**
   * Find candidate invoices for a payment
   */
  private async findCandidateInvoices(payment: {
    student_id: string | null;
    status: string;
    tenant_id: string;
  }) {
    return this.findCandidateInvoicesTx(this.prisma as unknown as Prisma.TransactionClient, payment);
  }

  /**
   * Find candidate invoices using a transaction client
   */
  private async findCandidateInvoicesTx(
    tx: Prisma.TransactionClient,
    payment: {
      student_id: string | null;
      status: string;
      tenant_id: string;
    },
  ): Promise<InvoiceCandidate[]> {
    if (!payment.student_id) return [];

    return tx.invoices.findMany({
      where: {
        student_id: payment.student_id,
        status: { in: ['pending', 'partially_paid'] },
        tenant_id: payment.tenant_id,
      },
      orderBy: { due_date: 'asc' },
    });
  }

  /**
   * Try to match payment across multiple invoices
   */
  private async tryMultipleInvoiceMatch(
    payment: { id: string; amount: Prisma.Decimal; currency: string | null },
    candidates: InvoiceCandidate[],
    tenantId: string,
  ): Promise<ReconciliationResult | null> {
    const remainingAmount = Number(payment.amount);
    const matchedInvoices: string[] = [];

    // Simulate match first
    let tempRemaining = remainingAmount;
    const toMatch: { invoice: InvoiceCandidate; amountToApply: number }[] = [];

    for (const invoice of candidates) {
      if (tempRemaining <= 0) break;
      const invAmount = Number(invoice.total_amount);
      const amountToApply = Math.min(tempRemaining, invAmount);

      toMatch.push({ invoice, amountToApply });
      tempRemaining -= amountToApply;
    }

    // Only apply if we match exactly (or close enough) with specific logic?
    // The original logic just applied sequentially until exhausted.
    // But original logic returned specific "matched" status only if `Math.abs(remainingAmount) < 0.01`.

    if (Math.abs(tempRemaining) < 0.01) {
      // Apply
      for (const { invoice, amountToApply } of toMatch) {
        await this.applyPaymentToInvoice(payment.id, invoice.id, amountToApply, tenantId);
        matchedInvoices.push(invoice.id);
      }

      return {
        payment_id: payment.id,
        matched_invoices: matchedInvoices,
        status: 'matched',
        confidence: 95,
        notes: `Payment matched across ${matchedInvoices.length} invoices`,
      };
    }

    return null;
  }

  /**
   * Try partial payment match
   */
  private async tryPartialMatch(
    payment: { id: string; amount: Prisma.Decimal; currency: string | null },
    candidates: InvoiceCandidate[],
    tenantId: string,
  ): Promise<ReconciliationResult | null> {
    const paymentAmount = Number(payment.amount);
    // Find invoice that can accept this as partial payment (invoice amount > payment amount)
    const matchingInvoice = candidates.find(
      (inv) => Number(inv.total_amount) > paymentAmount,
    );

    if (matchingInvoice) {
      await this.applyPaymentToInvoice(
        payment.id,
        matchingInvoice.id,
        paymentAmount,
        tenantId,
      );

      return {
        payment_id: payment.id,
        matched_invoices: [matchingInvoice.id],
        status: 'partial',
        confidence: 85,
        notes: `Partial payment of ${payment.currency || 'USD'} ${paymentAmount.toFixed(
          2,
        )} applied to invoice`,
      };
    }

    return null;
  }

  /**
   * Apply payment to invoice
   */
  async applyPaymentToInvoice(
    paymentId: string,
    invoiceId: string,
    amount: number,
    tenantId: string,
  ): Promise<void> {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    // Wrap in transaction to prevent read-modify-write race on invoice.amount_paid
    await this.prisma.$transaction(async (tx) => {
      // Verify tenant ownership
      const payment = await tx.payments.findFirst({
        where: { id: paymentId, tenant_id: tenantId },
      });
      if (!payment) throw new NotFoundException(`Payment ${paymentId} not found`);

      const invoiceRecord = await tx.invoices.findFirst({
        where: { id: invoiceId, tenant_id: tenantId },
      });
      if (!invoiceRecord) throw new NotFoundException(`Invoice ${invoiceId} not found`);

      // Link payment (primary link if 1:1)
      await tx.payments.update({
        where: { id: paymentId },
        data: { invoice_id: invoiceId },
      });

      // Update invoice status using the already-fetched record
      const totalPaid = (Number(invoiceRecord.amount_paid) || 0) + amount;
      const totalAmount = Number(invoiceRecord.total_amount);
      const newStatus =
        Math.abs(totalPaid - totalAmount) < 0.01 ? 'paid' : 'partially_paid';

      await tx.invoices.update({
        where: { id: invoiceId },
        data: {
          amount_paid: totalPaid,
          status: newStatus,
        },
      });
    });
  }

  /**
   * Create a credit note for an overpayment or refund.
   * Uses the credit_notes table in the Prisma schema.
   */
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
        remaining_balance: data.amount, // Full amount available initially
        reason: data.reason,
        notes: data.notes,
        refund_id: data.refundId,
        status: 'active',
        expires_at: data.expiresAt,
      },
    });
  }

  /**
   * Get all active credit notes for a student.
   */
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

  /**
   * Apply a credit note balance towards an invoice.
   */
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

      // Update credit note balance
      await tx.credit_notes.update({
        where: { id: creditNoteId },
        data: {
          remaining_balance: newBalance,
          status: newBalance <= 0 ? 'used' : 'active',
          updated_at: new Date(),
        },
      });

      // Record the application
      await tx.credit_note_applications.create({
        data: {
          credit_note_id: creditNoteId,
          invoice_id: invoiceId,
          amount_applied: amount,
        },
      });

      // Update invoice amount_paid
      const invoice = await tx.invoices.findUnique({ where: { id: invoiceId } });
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

      return { success: true, newBalance, creditNoteStatus: newBalance <= 0 ? 'used' : 'active' };
    });
  }

  async getHistory(userId: string, limit: number) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) return [];

    return this.prisma.payments.findMany({
      where: {
        tenant_id: user.tenant_id,
        status: 'completed',
        // Assuming completed payments with invoice link are reconciled
        invoices: { isNot: null },
      },
      take: limit,
      orderBy: { updated_at: 'desc' },
      include: {
        invoices: true,
        students: { select: { first_name: true, last_name: true } },
      },
    });
  }

  async autoMatchAll(userId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) return { matched: 0, unmatched: 0, errors: [] };

    const payments = await this.prisma.payments.findMany({
      where: {
        tenant_id: user.tenant_id,
        status: { not: 'completed' },
      },
      select: { id: true },
    });

    let matchedCount = 0;
    const errors: string[] = [];

    for (const p of payments) {
      try {
        const result = await this.reconcilePayment(p.id, user.tenant_id);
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
