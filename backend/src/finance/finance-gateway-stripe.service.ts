import { Injectable } from '@nestjs/common';
import axios from 'axios';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import {
  resolveChargeContext,
  isValidChargeAmount,
} from './finance-gateway-invoice.helper';

/**
 * Stripe student-fee PaymentIntent creation. Split out of
 * FinanceGatewayPaymentsService (Q-10 god-file limit). The charge amount is
 * validated against — and the currency derived from — the tenant-scoped
 * invoice, never the client-supplied amount or a hardcoded 'usd' (which billed
 * a KES invoice's numeric value in USD: a ~130x overcharge).
 */
@Injectable()
export class FinanceGatewayStripeService {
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
    const cfg = await this.gateways.get(userId, 'stripe');
    if (!t || !cfg || !cfg.is_enabled) return empty;
    const ctx = await resolveChargeContext(this.prisma, t, dto.invoiceId);
    if (!ctx || !isValidChargeAmount(dto.amount, ctx.balance)) return empty;
    try {
      const body = new URLSearchParams({
        amount: String(Math.round(dto.amount * 100)),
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
      const paymentIntentId = data.id ?? '';
      const clientSecret = data.client_secret ?? '';
      // Persist a pending payments row keyed by payment_reference = the Stripe
      // PaymentIntent id (the key the webhook's reconcileFeePayment matches on)
      // so payment_intent.succeeded has a row to credit. The webhook does the
      // credit (status pending -> completed); we MUST NOT credit here, or the
      // invoice would be double-credited. Mirrors initiateMpesa()/pendingPayment.
      if (paymentIntentId) {
        await this.pendingPayment(
          t,
          dto.invoiceId,
          ctx.studentId,
          dto.amount,
          paymentIntentId,
        );
      }
      return { clientSecret, paymentIntentId };
    } catch {
      return empty;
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
        payment_date: new Date(),
        status: 'pending',
      },
      select: { id: true },
    });
  }
}
