import { Injectable } from '@nestjs/common';
import axios from 'axios';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import {
  resolveChargeContext,
  isValidChargeAmount,
} from './finance-gateway-invoice.helper';

type MoMoResult = {
  success: boolean;
  transaction_id?: string;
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
      amount: number;
      reference: string;
    },
  ): Promise<MoMoResult> {
    const cfg = await this.gateways.get(userId, gateway);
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
    try {
      const res = await axios.post(
        cfg.collection_url as string,
        {
          amount: dto.amount,
          phone: dto.phone,
          externalId: dto.reference,
          payerMessage: 'Fee payment',
        },
        {
          headers: {
            Authorization: `Bearer ${cfg.api_key as string}`,
            ...(cfg.subscription_key
              ? { 'Ocp-Apim-Subscription-Key': cfg.subscription_key as string }
              : {}),
          },
          timeout: 15000,
        },
      );
      const data = res.data as { transactionId?: string; reference?: string };
      // Persist a pending payments row keyed by payment_reference = dto.reference
      // (the externalId we send the provider, which the mtn/airtel-webhook reads
      // back as referenceId). Without this row the webhook's amount-mismatch
      // guard + credit_invoice_amount_paid never engage and a paid fee never
      // credits the invoice. The webhook does the credit (pending -> completed),
      // so we MUST NOT credit here. Mirrors initiateMpesa()/createStripeIntent().
      await this.prisma.payments.create({
        data: {
          tenant_id: t,
          invoice_id: dto.invoiceId,
          student_id: ctx.studentId,
          amount: dto.amount,
          payment_method: gateway,
          payment_reference: dto.reference,
          receipt_number: dto.reference,
          payment_date: new Date(),
          status: 'pending',
        },
        select: { id: true },
      });
      return {
        success: true,
        status: 'pending',
        transaction_id: data.transactionId ?? data.reference ?? dto.reference,
      };
    } catch (e) {
      // envelope: intentional 200 — see note above (domain payment result).
      return {
        success: false,
        status: 'failed',
        error_message:
          (e as { message?: string })?.message ?? 'Initiation failed',
      };
    }
  }
}
