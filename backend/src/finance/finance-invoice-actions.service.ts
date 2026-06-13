import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SendInvoiceReminderDto } from './dto/send-invoice-reminder.dto';
import { VoidInvoiceDto } from './dto/void-invoice.dto';
import { VerifyReceiptStatusDto } from './dto/verify-receipt-status.dto';
import { creditInvoice } from './credit-invoice';

/**
 * Per-invoice / per-receipt lifecycle actions that the portal hits as discrete
 * verbs (cancel, void, send-reminder, receipt verify). Every method derives the
 * tenant from the caller's JWT (profiles.tenant_id) and scopes the write by it,
 * so a caller can never touch another tenant's invoice or payment.
 */
@Injectable()
export class FinanceInvoiceActionsService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /** Set an invoice to cancelled (used by the subscription-cancel flow). */
  async cancelInvoice(userId: string, invoiceId: string) {
    const t = await this.tenant(userId);
    if (!t) throw new ForbiddenException('No tenant context');
    const { count } = await this.prisma.invoices.updateMany({
      where: { id: invoiceId, tenant_id: t, deleted_at: null },
      data: { status: 'cancelled', updated_at: new Date() },
    });
    if (count === 0) throw new NotFoundException('Invoice not found');
    return { success: true, id: invoiceId, status: 'cancelled' };
  }

  /**
   * Void / write off an invoice. The void reason (metadata) is folded into the
   * notes column because invoices has no JSON metadata field.
   */
  async voidInvoice(userId: string, invoiceId: string, dto: VoidInvoiceDto) {
    const t = await this.tenant(userId);
    if (!t) throw new ForbiddenException('No tenant context');
    const reason =
      dto.metadata && typeof dto.metadata.voided_reason === 'string'
        ? dto.metadata.voided_reason
        : undefined;
    const data: { status: string; updated_at: Date; notes?: string } = {
      status: dto.status ?? 'cancelled',
      updated_at: new Date(),
    };
    if (reason) data.notes = `Voided: ${reason}`;
    const { count } = await this.prisma.invoices.updateMany({
      where: { id: invoiceId, tenant_id: t, deleted_at: null },
      data,
    });
    if (count === 0) throw new NotFoundException('Invoice not found');
    return { success: true, id: invoiceId, status: data.status };
  }

  /**
   * Log a payment reminder for one invoice. The send itself is delegated to the
   * existing notification pipeline (out of scope here); this records the attempt
   * in fee_reminder_logs so reminder stats/history stay accurate.
   */
  async sendReminder(
    userId: string,
    invoiceId: string,
    dto: SendInvoiceReminderDto,
  ) {
    const t = await this.tenant(userId);
    if (!t) throw new ForbiddenException('No tenant context');
    const invoice = await this.prisma.invoices.findFirst({
      where: { id: invoiceId, tenant_id: t, deleted_at: null },
      select: { id: true, student_id: true },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    const log = await this.prisma.fee_reminder_logs.create({
      data: {
        tenant_id: t,
        invoice_id: invoiceId,
        student_id: invoice.student_id,
        channel: dto.channel ?? 'email',
        status: 'sent',
        sent_at: new Date(),
      },
    });
    return { success: true, log_id: log.id };
  }

  /**
   * Mark a payment receipt (a payments row) as verified / rejected. The read is
   * tenant- and soft-delete-scoped so an out-of-tenant or deleted receipt 404s
   * rather than being mutated. The money-received transition (→ 'completed') is
   * claimed with a status-guarded updateMany compare-and-set and credits the
   * linked invoice exactly once on the winning claim (R14-03); all other
   * statuses never credit, so a plain scoped update suffices.
   */
  async verifyReceipt(
    userId: string,
    receiptId: string,
    dto: VerifyReceiptStatusDto,
  ) {
    const t = await this.tenant(userId);
    if (!t) throw new ForbiddenException('No tenant context');
    return this.prisma.$transaction(async (tx) => {
      // Read the prior state so a transition INTO 'completed' (the only
      // money-received status) credits the linked invoice exactly once — never
      // flipping the payment to paid while the invoice stays pending/partial
      // (R4-18). Re-verifying an already-completed receipt must not re-credit.
      const receipt = await tx.payments.findFirst({
        where: { id: receiptId, tenant_id: t, deleted_at: null },
        select: { invoice_id: true, status: true, amount: true },
      });
      if (!receipt) throw new NotFoundException('Receipt not found');

      const notesPatch = dto.notes !== undefined ? { notes: dto.notes } : {};

      if (dto.status === 'completed') {
        // R14-03: the in-memory `receipt.status !== 'completed'` read above is a
        // stale-read guard, NOT a claim. Under Read-Committed (Prisma default)
        // two concurrent verify-completed calls for the same pending receipt both
        // read status !== 'completed' and would each call the additive
        // creditInvoice() → permanent double-credit of amount_paid. Claim the
        // →completed transition with a status-guarded updateMany (compare-and-set,
        // still tenant + soft-delete scoped) and credit ONLY on the winning claim
        // (claimed.count > 0) — exactly-once, mirroring payments-write.service.ts
        // reconcile (R9-08) and reconciliation-matching.service.ts.
        const claimed = await tx.payments.updateMany({
          where: {
            id: receiptId,
            tenant_id: t,
            deleted_at: null,
            status: { not: 'completed' },
          },
          data: { status: 'completed', ...notesPatch, updated_at: new Date() },
        });
        if (claimed.count > 0 && receipt.invoice_id) {
          await creditInvoice(tx, t, receipt.invoice_id, receipt.amount);
        }
        return { success: true, id: receiptId, status: 'completed' };
      }

      // Non-money statuses (verified / rejected / flagged / pending / failed)
      // never credit, so there is no double-credit window — a plain scoped
      // update is sufficient (the read above already enforced tenant +
      // soft-delete scope).
      await tx.payments.update({
        where: { id: receiptId },
        data: { status: dto.status, ...notesPatch, updated_at: new Date() },
      });
      return { success: true, id: receiptId, status: dto.status };
    });
  }
}
