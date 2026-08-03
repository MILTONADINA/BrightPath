import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import {
  resolveChargeContext,
  isValidChargeAmount,
  assertCallerLinkedToInvoiceStudent,
} from './finance-gateway-invoice.helper';
import {
  findRecentPendingPayment,
  releaseInvoicePaymentAttempt,
  reserveInvoicePaymentAttempt,
} from './pending-payment-idempotency.helper';
import * as momo from './momo-request-to-pay.helper';
import { createMomoPendingPayment } from './momo-pending-payment.helper';

type MoMoResult = {
  success: boolean;
  transaction_id?: string;
  // The pending payments row id — the portal MTN/Airtel status pages poll
  // GET /payments/:id with this to track pending -> completed (mirrors M-Pesa).
  paymentId?: string;
  error_message?: string;
  status: 'pending' | 'completed' | 'failed';
};

/**
 * MTN / Airtel mobile-money initiation — config-driven (gateway = 'mtn'|'airtel').
 * Reads the encrypted collection_url + api_key from the gateway settings and POSTs
 * the request-to-pay. Fully built; fails gracefully until credentials are supplied.
 */
@Injectable()
export class FinanceMomoService {
  private readonly logger = new Logger(FinanceMomoService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gateways: FinanceGatewaySettingsService,
  ) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  async initiate(
    userId: string,
    gateway: 'mtn' | 'airtel',
    dto: {
      invoiceId: string;
      phone: string;
      amount: number; // justified: charge context validates this provider-bound value.
      reference: string;
    },
    authorizedRoles?: string[],
  ): Promise<MoMoResult> {
    const cfg = await this.gateways.getForCharge(userId, gateway);
    // envelope: intentional 200 — payment-initiation outcome is a domain
    // result ({success,status,error_message}) that clients poll/display;
    // a failed request-to-pay is data, not an HTTP transport error.
    if (!cfg || !cfg.is_enabled || !cfg.collection_url) {
      return {
        success: false,
        status: 'failed',
        error_message: 'Gateway not configured',
      };
    }
    // Anchor the charged amount to the tenant-scoped invoice balance — never
    // trust the client-supplied amount. Blocks cross-tenant invoices, zero/
    // negative amounts, and overcharging beyond what is owed.
    const t = await this.tenant(userId);
    if (!t) {
      return { success: false, status: 'failed', error_message: 'No tenant' };
    }
    const ctx = await resolveChargeContext(this.prisma, t, dto.invoiceId);
    if (!ctx || !isValidChargeAmount(dto.amount, ctx.balance)) {
      return {
        success: false,
        status: 'failed',
        error_message: 'Invalid amount',
      };
    }
    // R16-02: a PARENT/STUDENT-only caller must be LINKED to the invoice's
    // student (derived, never client-supplied) — otherwise a parent could
    // request-to-pay against / probe another family's same-tenant invoice. Staff
    // pass through; a non-linked parent gets a 403 (ForbiddenException).
    await assertCallerLinkedToInvoiceStudent(
      this.prisma,
      userId,
      t,
      ctx,
      authorizedRoles,
    );
    // R77-02 idempotency: a double-click / offline-replay must NOT POST a 2nd
    // request-to-pay (2nd prompt + over-collection) or write a 2nd pending row.
    // BEFORE the POST, short-circuit to any recent still-pending row for this
    // (tenant, invoice, amount, gateway), echoing its reference back so the
    // client keeps polling the original request-to-pay.
    const currency = momo.resolveMomoSettlementCurrency(cfg, ctx.currency);
    if (!currency) return momo.invalidMomoCurrencyResult();
    const dup = await findRecentPendingPayment(this.prisma, {
      tenantId: t,
      invoiceId: dto.invoiceId,
      amount: dto.amount,
      paymentMethod: gateway,
      nowMs: Date.now(),
    });
    if (dup) {
      if (!momo.matchesMomoCurrency(dup.currency, currency))
        return momo.invalidMomoCurrencyResult();
      return {
        success: true,
        status: 'pending',
        transaction_id: dup.payment_reference ?? dto.reference,
        paymentId: dup.id,
      };
    }
    const reservation = await reserveInvoicePaymentAttempt(this.prisma, {
      tenantId: t,
      invoiceId: dto.invoiceId,
      paymentMethod: gateway,
      nowMs: Date.now(),
    });
    if (!reservation) {
      return {
        success: false,
        status: 'failed',
        error_message: 'Payment already pending for invoice',
      };
    }
    // Phase 1: POST the request-to-pay. A network/auth/timeout failure here
    // raised no charge, so the `failed` envelope (intentional 200 — a failed
    // request-to-pay is a domain result clients poll/display, not an HTTP
    // transport error) is safe — but log it so gateway outages on a money path
    // are not invisible to operators / Sentry (the old bare catch swallowed it).
    let data: { transactionId?: string; reference?: string };
    try {
      data = await momo.raiseMomoRequestToPay(
        momo.momoRequestToPayArgs(cfg, dto, currency),
      );
    } catch (e) {
      this.logger.error(
        `${gateway} MoMo request-to-pay failed for invoice ${dto.invoiceId} (tenant ${t}, ref ${dto.reference}): ${(e as { message?: string })?.message ?? String(e)}`,
      );
      await releaseInvoicePaymentAttempt(this.prisma, reservation, gateway);
      return {
        success: false,
        status: 'failed',
        error_message:
          (e as { message?: string })?.message ?? 'Initiation failed',
      };
    }
    // Phase 2: persist a pending payments row keyed by payment_reference =
    // dto.reference (the externalId the provider echoes back as referenceId to
    // the mtn/airtel-webhook). Without this row the webhook's amount-mismatch
    // guard + credit_invoice_amount_paid never engage and a paid fee never
    // credits the invoice. The webhook does the credit (pending -> completed),
    // so we MUST NOT credit here. Mirrors initiateMpesa()/createStripeIntent().
    //
    // A failure here is CRITICAL and must NOT be swallowed into a silent `failed`
    // envelope: the request-to-pay is already live at the provider, so if the
    // payer confirms it the money is collected with NO row for the webhook to
    // reconcile against — the payment is lost to the invoice. Surface it (502
    // PAYMENT_GATEWAY_ERROR) + log the orphaned reference so an operator can
    // reconcile, rather than reporting a recoverable-looking initiation failure.
    try {
      const paymentId = await createMomoPendingPayment(this.prisma, {
        tenantId: t,
        invoiceId: dto.invoiceId,
        studentId: ctx.studentId,
        amount: dto.amount,
        currency,
        gateway,
        reference: dto.reference,
      });
      // Echo the pending row id back as paymentId so the portal can poll
      // GET /payments/:id for pending -> completed (mirrors initiateMpesa()).
      return {
        success: true,
        status: 'pending',
        transaction_id: data.transactionId ?? data.reference ?? dto.reference,
        paymentId,
      };
    } catch (e) {
      this.logger.error(
        `${gateway} MoMo request-to-pay raised for invoice ${dto.invoiceId} (tenant ${t}, ref ${dto.reference}) but the pending payments row failed to persist — manual reconciliation required: ${(e as { message?: string })?.message ?? String(e)}`,
      );
      throw new DomainException(
        ErrorCode.PAYMENT_GATEWAY_ERROR,
        'Payment was initiated but could not be recorded. Please contact support before retrying.',
        { reference: dto.reference, invoiceId: dto.invoiceId },
      );
    }
  }
}
