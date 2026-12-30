import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { SendInvoiceReminderDto } from './dto/send-invoice-reminder.dto';
import { VoidInvoiceDto } from './dto/void-invoice.dto';
import { VerifyReceiptStatusDto } from './dto/verify-receipt-status.dto';
import { writeNonMoneyReceiptStatus } from './receipt-status-write';
import { emitReceiptAudit } from './receipt-audit.util';
import { sendResolvedInvoiceReminder } from './finance-reminder-delivery.helper';
import { assertFeeReminderDispatchPermitted } from './fee-reminder-dispatch-gate.helper';
import { applyInvoiceCancel } from './invoice-cancel-guard';
import { completeReceipt } from './receipt-completion.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { paymentOrganizationWhere } from './finance-organization-scope.helper';
import { voidInvoiceWithAudit } from './invoice-void.helper';
import { lockAndAssertPaymentRelations } from './finance-exact-relation-guard.helper';
import { ApiReplayEffectBoundaryService } from '../common/api-replay/api-replay-effect-boundary.service';
import { financeForbidden } from './finance-refusal';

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
    private readonly supabase: SupabaseService,
    private readonly effects: ApiReplayEffectBoundaryService,
  ) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /** Set an invoice to cancelled (used by the subscription-cancel flow). */
  async cancelInvoice(
    userId: string,
    invoiceId: string,
    actorScope?: ActorOrganizationScope,
  ) {
    const t = await this.tenant(userId);
    if (!t) throw financeForbidden('No tenant context');
    // Guard: only a cancellable, unpaid invoice may be cancelled (409 else).
    await this.prisma.$transaction((tx) =>
      applyInvoiceCancel(
        tx,
        t,
        invoiceId,
        {
          status: 'cancelled',
          updated_at: new Date(),
        },
        actorScope,
      ),
    );
    return { success: true, id: invoiceId, status: 'cancelled' };
  }

  /** Void an invoice and persist its authoritative audit atomically. */
  async voidInvoice(
    userId: string,
    invoiceId: string,
    dto: VoidInvoiceDto,
    actorScope?: ActorOrganizationScope,
  ) {
    const t = await this.tenant(userId);
    if (!t) throw financeForbidden('No tenant context');
    return voidInvoiceWithAudit(
      this.prisma,
      t,
      userId,
      invoiceId,
      dto,
      actorScope,
    );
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
    actorScope?: ActorOrganizationScope,
  ) {
    assertFeeReminderDispatchPermitted('legacy:invoice.send-reminder');
    const t = await this.tenant(userId);
    if (!t) throw financeForbidden('No tenant context');
    return sendResolvedInvoiceReminder(
      this.prisma,
      this.supabase.getClient(),
      t,
      invoiceId,
      dto,
      requestIdempotencyKey,
      actorScope,
      { boundary: this.effects, actorId: userId },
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
    actorScope?: ActorOrganizationScope,
  ) {
    const t = await this.tenant(userId);
    if (!t) throw financeForbidden('No tenant context');
    return this.prisma.$transaction(async (tx) => {
      const notesPatch = dto.notes !== undefined ? { notes: dto.notes } : {};
      const ax = { tx, t, userId, receiptId };
      if (dto.status === 'completed') {
        const result = await completeReceipt(
          tx,
          t,
          receiptId,
          notesPatch,
          actorScope,
        );
        if (result.changed) {
          await emitReceiptAudit(ax, result.previousStatus, 'completed');
        }
        return { success: true, id: receiptId, status: 'completed' };
      }

      await lockAndAssertPaymentRelations(tx, {
        tenantId: t,
        paymentId: receiptId,
        context: 'Receipt status update',
        actorScope,
      });

      // Prior state drives exactly-once crediting on a →'completed' transition,
      // re-credit avoidance on re-verify (R4-18), and the audit reversed flag.
      const receipt = await tx.payments.findFirst({
        where: {
          id: receiptId,
          tenant_id: t,
          deleted_at: null,
          ...paymentOrganizationWhere(actorScope, t),
        },
        select: { invoice_id: true, status: true, amount: true },
      });
      if (!receipt) throw new NotFoundException('Receipt not found');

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
      await emitReceiptAudit(ax, receipt.status, status);
      return { success: true, id: receiptId, status };
    });
  }
}
