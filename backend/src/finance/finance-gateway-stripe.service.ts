import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import {
  resolveChargeContext,
  isValidChargeAmount,
  assertCallerLinkedToInvoiceStudent,
  toStripeMinorUnit,
} from './finance-gateway-invoice.helper';
import { stripeDuplicatePendingPaymentRef } from './pending-payment-idempotency.helper';

/**
 * Stripe student-fee PaymentIntent creation. Split out of
 * FinanceGatewayPaymentsService (Q-10 god-file limit). The charge amount is
 * validated against — and the currency derived from — the tenant-scoped
 * invoice, never the client-supplied amount or a hardcoded 'usd' (which billed
 * a KES invoice's numeric value in USD: a ~130x overcharge).
 */
@Injectable()
export class FinanceGatewayStripeService {
  private readonly logger = new Logger(FinanceGatewayStripeService.name);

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

  async createStripeIntent(
    userId: string,
    dto: { invoiceId: string; amount: number },
  ): Promise<{ clientSecret: string; paymentIntentId: string }> {
    const empty = { clientSecret: '', paymentIntentId: '' };
    const t = await this.tenant(userId);
    const cfg = await this.gateways.getForCharge(userId, 'stripe');
    if (!t || !cfg || !cfg.is_enabled) return empty;
    const ctx = await resolveChargeContext(this.prisma, t, dto.invoiceId);
    if (!ctx || !isValidChargeAmount(dto.amount, ctx.balance)) return empty;
    // R16-02: a PARENT/STUDENT-only caller must be LINKED to the invoice's
    // student (derived, never client-supplied) — otherwise a parent could create
    // a PaymentIntent against / probe another family's same-tenant invoice. Staff
    // pass through; a non-linked parent gets a 403 (ForbiddenException).
    await assertCallerLinkedToInvoiceStudent(this.prisma, userId, t, ctx);

    // R77-02 idempotency: short-circuit a double-click/replay to a recent
    // still-pending stripe row by re-fetching its PaymentIntent (same
    // client_secret) so the client confirms the original rather than a 2nd one.
    const dupRef = await stripeDuplicatePendingPaymentRef(this.prisma, {
      tenantId: t,
      invoiceId: dto.invoiceId,
      amount: dto.amount,
      nowMs: Date.now(),
    });
    if (dupRef) {
      const existing = await this.fetchIntent(cfg.secret_key as string, dupRef);
      if (existing) return existing;
    }

    // Phase 1: create the PaymentIntent at Stripe. A network/auth/timeout
    // failure here means NO money was moved and NO intent exists, so returning
    // empty is safe — but we log it (the previous bare `catch {}` made gateway
    // outages on a money path completely invisible to operators / Sentry).
    let paymentIntentId = '';
    let clientSecret = '';
    try {
      const body = new URLSearchParams({
        // Currency-aware smallest-unit conversion: zero-decimal currencies
        // (UGX/RWF/XOF/XAF/… — much of the African market) must NOT be x100,
        // else every charge overcharges 100x.
        amount: String(toStripeMinorUnit(dto.amount, ctx.currency)),
        currency: ctx.currency,
        // snake_case key: the stripe-webhook reads metadata.invoice_id to mark
        // the invoice paid. camelCase 'invoiceId' would silently no-op there.
        'metadata[invoice_id]': dto.invoiceId,
      });
      const res = await axios.post(
        'https://api.stripe.com/v1/payment_intents',
        body.toString(),
        {
          headers: {
            Authorization: `Bearer ${cfg.secret_key as string}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          timeout: 15000,
        },
      );
      const data = res.data as { client_secret?: string; id?: string };
      paymentIntentId = data.id ?? '';
      clientSecret = data.client_secret ?? '';
    } catch (err) {
      this.logger.error(
        `Stripe PaymentIntent creation failed for invoice ${dto.invoiceId} (tenant ${t}): ${(err as Error)?.message ?? err}`,
      );
      return empty;
    }

    if (!paymentIntentId) return empty;

    // Phase 2: persist the pending payments row keyed by payment_reference =
    // the Stripe PaymentIntent id (the key the webhook's reconcileFeePayment
    // matches on) so payment_intent.succeeded has a row to credit. The webhook
    // does the credit (status pending -> completed); we MUST NOT credit here,
    // or the invoice would be double-credited. Mirrors initiateMpesa().
    //
    // A failure here is CRITICAL and must NOT be swallowed: the intent already
    // exists on Stripe with metadata[invoice_id], so if it is ever confirmed
    // the money is collected with NO pending row for the webhook to reconcile
    // against — the payment would be lost to the invoice. Surface it (502
    // PAYMENT_GATEWAY_ERROR) AND log the orphaned intent id so an operator can
    // reconcile, rather than returning a silent empty success-shaped result.
    try {
      await this.pendingPayment(
        t,
        dto.invoiceId,
        ctx.studentId,
        dto.amount,
        paymentIntentId,
      );
    } catch (err) {
      this.logger.error(
        `Stripe PaymentIntent ${paymentIntentId} created for invoice ${dto.invoiceId} (tenant ${t}) but the pending payments row failed to persist — manual reconciliation required: ${(err as Error)?.message ?? err}`,
      );
      throw new DomainException(
        ErrorCode.PAYMENT_GATEWAY_ERROR,
        'Payment was initiated but could not be recorded. Please contact support before retrying.',
        { paymentIntentId, invoiceId: dto.invoiceId },
      );
    }

    return { clientSecret, paymentIntentId };
  }

  /**
   * R77-02: re-fetch an existing PaymentIntent so an idempotent re-initiate
   * returns the SAME client_secret (no 2nd intent created). A retrieval failure
   * (e.g. the intent expired/was cancelled) returns null so the caller falls
   * through to creating a fresh intent rather than 502-ing on a stale row.
   */
  private async fetchIntent(
    secretKey: string,
    paymentIntentId: string,
  ): Promise<{ clientSecret: string; paymentIntentId: string } | null> {
    try {
      const res = await axios.get(
        `https://api.stripe.com/v1/payment_intents/${paymentIntentId}`,
        { headers: { Authorization: `Bearer ${secretKey}` }, timeout: 15000 },
      );
      const data = res.data as { client_secret?: string; id?: string };
      if (!data.id || !data.client_secret) return null;
      return { clientSecret: data.client_secret, paymentIntentId: data.id };
    } catch (err) {
      this.logger.warn(
        `Stripe PaymentIntent ${paymentIntentId} re-fetch failed on idempotent re-initiate; creating a fresh intent: ${(err as Error)?.message ?? err}`,
      );
      return null;
    }
  }

  /** Create a pending payment row for an in-flight Stripe PaymentIntent. */
  private async pendingPayment(
    tenantId: string,
    invoiceId: string,
    studentId: string,
    amount: number,
    reference: string,
  ): Promise<void> {
    await this.prisma.payments.create({
      data: {
        tenant_id: tenantId,
        invoice_id: invoiceId,
        student_id: studentId,
        amount,
        payment_method: 'stripe',
        payment_reference: reference,
        receipt_number: reference,
        // payment_date is @db.Date (date-only). Writing new Date() (a UTC
        // timestamp) truncates to the UTC calendar date — off-by-one for an
        // early-morning create in a UTC+ tenant (and payment_date is indexed +
        // surfaces on receipts). Store the tenant-LOCAL calendar date.
        payment_date: await resolveTenantLocalDate(this.prisma, tenantId),
        status: 'pending',
      },
      select: { id: true },
    });
  }
}
