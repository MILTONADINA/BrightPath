import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { SupabaseService } from '../supabase/supabase.service';
import { SendInvoiceReminderDto } from './dto/send-invoice-reminder.dto';
import { VoidInvoiceDto } from './dto/void-invoice.dto';
import { VerifyReceiptStatusDto } from './dto/verify-receipt-status.dto';
import { writeNonMoneyReceiptStatus } from './receipt-status-write';
import { emitReceiptAudit } from './receipt-audit.util';
import { sendResolvedInvoiceReminder } from './finance-reminder-delivery.helper';
import { applyInvoiceCancel } from './invoice-cancel-guard';
import { completeReceipt } from './receipt-completion.helper';

/**
 * Per-invoice / per-receipt lifecycle actions that the portal hits as discrete
 * verbs (cancel, void, send-reminder, receipt verify). Every method derives the
 * tenant from the caller's JWT (profiles.tenant_id) and scopes the write by it,
 * so a caller can never touch another tenant's invoice or payment.
 */
@Injectable()
export class FinanceInvoiceActionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly supabase: SupabaseService,
  ) {}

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
    // Guard: only a cancellable, unpaid invoice may be cancelled (409 else).
    await applyInvoiceCancel(this.prisma, t, invoiceId, {
      status: 'cancelled',
      updated_at: new Date(),
    });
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
    // Void's ONLY coherent outcome is 'cancelled' — never client-supplied, so a
    // void can't forge a money-bearing status (paid/partial) on an unpaid invoice.
    const data: { status: string; updated_at: Date; notes?: string } = {
      status: 'cancelled',
      updated_at: new Date(),
    };
    if (reason) data.notes = `Voided: ${reason}`;
    // Guard: a paid/terminal invoice cannot be voided (409); missing → 404.
    await applyInvoiceCancel(this.prisma, t, invoiceId, data);
    return { success: true, id: invoiceId, status: data.status };
  }

  /**
   * Send a payment reminder for one invoice and record a TRUTHFUL delivery state.
   *
   * R16-06: the old path wrote fee_reminder_logs.status = 'sent' + returned
   * { success: true } BEFORE (in fact, instead of) any provider delivery — a
   * fabricated success that lied to the bursar's toast and inflated the reminder
   * delivery-rate dashboard (FinanceFeeRemindersService.stats counts 'sent').
   *
   * Now we (1) write the log as 'queued' first, (2) resolve contacts only from
   * tenant-scoped server data, (3) attempt email locally or phone delivery via
   * the service-role-only relay, then (4) flip the log to the real outcome.
   * 'sent' requires provider acceptance; failures stay visible to the caller.
   */
  async sendReminder(
    userId: string,
    invoiceId: string,
    dto: SendInvoiceReminderDto,
    requestIdempotencyKey?: string,
  ) {
    const t = await this.tenant(userId);
    if (!t) throw new ForbiddenException('No tenant context');
    return sendResolvedInvoiceReminder(
      this.prisma,
      this.supabase.getClient(),
      t,
      invoiceId,
      dto,
      requestIdempotencyKey,
    );
  }

  /**
   * Mark a payment receipt verified / rejected. Read is tenant + soft-delete
   * scoped (else 404). The →'completed' transition is a status-guarded
   * compare-and-set that credits the invoice exactly once (R14-03); BOTH it and
   * a credit-reversing chargeback/fraud downgrade emit an audit row, mirroring
   * PaymentsWriteService.reconcile so nothing money-moving is silent.
   */
  async verifyReceipt(
    userId: string,
    receiptId: string,
    dto: VerifyReceiptStatusDto,
  ) {
    const t = await this.tenant(userId);
    if (!t) throw new ForbiddenException('No tenant context');
    return this.prisma.$transaction(async (tx) => {
      // Prior state drives exactly-once crediting on a →'completed' transition,
      // re-credit avoidance on re-verify (R4-18), and the audit reversed flag.
      const receipt = await tx.payments.findFirst({
        where: { id: receiptId, tenant_id: t, deleted_at: null },
        select: { invoice_id: true, status: true, amount: true },
      });
      if (!receipt) throw new NotFoundException('Receipt not found');

      const notesPatch = dto.notes !== undefined ? { notes: dto.notes } : {};
      const ax = { audit: this.audit, t, userId, receiptId };

      if (dto.status === 'completed') {
        const changed = await completeReceipt(
          tx,
          t,
          receiptId,
          receipt,
          notesPatch,
        );
        if (changed) {
          emitReceiptAudit(ax, receipt.status, 'completed');
        }
        return { success: true, id: receiptId, status: 'completed' };
      }

      // Non-money statuses never credit going IN, but a money-received receipt
      // can be downgraded here (chargeback / bounced cheque / fraud);
      // writeNonMoneyReceiptStatus reverses that prior credit exactly-once via a
      // status-guarded claim (R6-20 mirror). The audit records the downgrade.
      const status = await writeNonMoneyReceiptStatus(
        tx,
        t,
        receiptId,
        dto.status,
        receipt,
        notesPatch,
      );
      emitReceiptAudit(ax, receipt.status, status);
      return { success: true, id: receiptId, status };
    });
  }
}
