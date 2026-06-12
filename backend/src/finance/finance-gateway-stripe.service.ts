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
        'metadata[invoiceId]': dto.invoiceId,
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
      return {
        clientSecret: data.client_secret ?? '',
        paymentIntentId: data.id ?? '',
      };
    } catch {
      return empty;
    }
  }
}
