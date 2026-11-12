import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import {
  resolveChargeContext,
  isValidChargeAmount,
  assertCallerLinkedToInvoiceStudent,
} from './finance-gateway-invoice.helper';
import { exactStripeChargeAmount } from './stripe-currency-amount.helper';
import {
  closeProviderCancelledStripeAttempt,
  reserveInvoicePaymentAttempt,
  resumeIndeterminateStripePaymentAttempt,
  stripeDuplicatePendingPaymentRef,
} from './pending-payment-idempotency.helper';
import { fetchStripePendingIntent } from './stripe-pending-intent.helper';
import { StripeIntentResult } from './stripe-intent-result';
import { initiateReservedStripeIntent } from './stripe-intent-initiation.helper';
import { resolveFinanceTenant } from './finance-tenant-context.helper';
import {
  admitCollect,
  FinanceProviderGate,
} from './finance-provider-decision-gate.helper';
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
    private readonly providerGate?: FinanceProviderGate,
  ) {}
  async createStripeIntent(
    userId: string,
    dto: { invoiceId: string; amount: string },
    authorizedRoles?: string[],
    trustedTenantId?: string,
  ): Promise<StripeIntentResult> {
    const empty = { clientSecret: '', paymentIntentId: '' };
    const t = await resolveFinanceTenant(this.prisma, userId, trustedTenantId);
    const cfg =
      trustedTenantId === undefined
        ? await this.gateways.getForCharge(userId, 'stripe')
        : await this.gateways.getForCharge(userId, 'stripe', trustedTenantId);
    const publishableKey =
      typeof cfg?.publishable_key === 'string' ? cfg.publishable_key : '';
    const secretKey = typeof cfg?.secret_key === 'string' ? cfg.secret_key : '';
    // A PaymentIntent is unusable without the publishable key from the SAME
    // tenant gateway row. Fail before creating money-moving provider state.
    if (
      !t ||
      !cfg?.is_enabled ||
      cfg.is_test_mode === true ||
      !publishableKey ||
      !secretKey
    )
      return empty;
    const ctx = await resolveChargeContext(this.prisma, t, dto.invoiceId);
    if (!ctx) return empty;
    // R16-02: a PARENT/STUDENT-only caller must be LINKED to the invoice's
    // student (derived, never client-supplied) — otherwise a parent could create
    // a PaymentIntent against / probe another family's same-tenant invoice. Staff
    // pass through; a non-linked parent gets a 403 (ForbiddenException).
    await assertCallerLinkedToInvoiceStudent(
      this.prisma,
      userId,
      t,
      ctx,
      authorizedRoles,
    );
    // A foreign family must not distinguish valid/invalid balance or currency
    // spellings for an invoice it cannot access.
    if (!isValidChargeAmount(dto.amount, ctx.balance)) return empty;
    const charge = exactStripeChargeAmount(String(dto.amount), ctx.currency);
    if (!charge) return empty;

    const dupRef = await stripeDuplicatePendingPaymentRef(this.prisma, {
      tenantId: t,
      invoiceId: dto.invoiceId,
      amount: dto.amount,
      nowMs: Date.now(),
    });
    if (dupRef) {
      const existing = await fetchStripePendingIntent(
        secretKey,
        dupRef.reference,
        {
          invoiceId: dto.invoiceId,
          amountMinor: charge.minorUnit,
          currency: ctx.currency,
          livemode: cfg.is_test_mode === false,
        },
        this.logger,
        () =>
          closeProviderCancelledStripeAttempt(this.prisma, {
            tenantId: t,
            invoiceId: dto.invoiceId,
            paymentId: dupRef.paymentId,
            paymentIntentId: dupRef.reference,
          }),
      );
      if (existing) {
        return {
          ...existing,
          publishableKey,
          paymentId: dupRef.paymentId,
          currency: ctx.currency.toUpperCase(),
        };
      }
    }
    // Feature 73: re-reading an existing intent (above) is reconciliation;
    // creating or re-raising one is a new effect needing an exact decision.
    await admitCollect(this.providerGate, t, 'stripe', ctx.currency, cfg);
    const nowMs = Date.now();
    const reservation =
      (await resumeIndeterminateStripePaymentAttempt(this.prisma, {
        tenantId: t,
        invoiceId: dto.invoiceId,
        amount: dto.amount,
        nowMs,
      })) ??
      (await reserveInvoicePaymentAttempt(this.prisma, {
        tenantId: t,
        invoiceId: dto.invoiceId,
        paymentMethod: 'stripe',
        amount: dto.amount,
        nowMs,
      }));
    if (!reservation) return empty;
    const initiated = await initiateReservedStripeIntent(
      { prisma: this.prisma, logger: this.logger },
      {
        reservation,
        secretKey,
        invoiceId: dto.invoiceId,
        tenantId: t,
        studentId: ctx.studentId,
        organizationId: ctx.organizationId,
        majorUnit: charge.majorUnit,
        minorUnit: charge.minorUnit,
        currency: ctx.currency,
        livemode: cfg.is_test_mode === false,
        nowMs,
      },
    );
    if (!initiated) return empty;

    return {
      clientSecret: initiated.clientSecret,
      paymentIntentId: initiated.paymentIntentId,
      publishableKey,
      paymentId: initiated.paymentId,
      currency: ctx.currency.toUpperCase(),
    };
  }
}
