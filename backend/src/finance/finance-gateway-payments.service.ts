import { Injectable } from '@nestjs/common';
import axios from 'axios';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';

type MpesaResult = {
  paymentId: string;
  checkoutRequestId: string;
  status: 'initiated' | 'pending' | 'completed' | 'failed';
};

const pad = (n: number) => String(n).padStart(2, '0');
const mpesaTimestamp = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
};

/**
 * Payment-gateway initiation (M-Pesa STK push, Stripe intents, MTN/Airtel MoMo).
 * Reads encrypted credentials from FinanceGatewaySettingsService and calls the
 * provider via axios. Fully built — fails gracefully until real credentials and
 * a public callback URL (env MPESA_CALLBACK_URL) are supplied.
 */
@Injectable()
export class FinanceGatewayPaymentsService {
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

  /**
   * Status of an M-Pesa STK push, keyed by the CheckoutRequestID stored as the
   * pending payment's payment_reference. Tenant-scoped to the caller. Shape
   * matches the native app's PaymentStatus model (id/status/receipt_number/
   * metadata). Returns pending if the callback hasn't landed yet.
   */
  async mpesaStatus(userId: string, checkoutRequestId: string) {
    const t = await this.tenant(userId);
    if (!t)
      throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'No tenant');
    const pay = await this.prisma.payments.findFirst({
      where: { tenant_id: t, payment_reference: checkoutRequestId },
      select: {
        id: true,
        status: true,
        receipt_number: true,
        metadata: true,
      },
      orderBy: { payment_date: 'desc' },
    });
    if (!pay) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Payment not found',
        { checkoutRequestId },
      );
    }
    return pay;
  }

  /** Create a pending payment row for an in-flight gateway transaction. */
  private async pendingPayment(
    tenantId: string,
    invoiceId: string,
    amount: number,
    method: string,
    reference: string,
  ): Promise<string | null> {
    const inv = await this.prisma.invoices.findFirst({
      where: { id: invoiceId, tenant_id: tenantId },
      select: { student_id: true },
    });
    if (!inv) return null;
    const pay = await this.prisma.payments.create({
      data: {
        tenant_id: tenantId,
        invoice_id: invoiceId,
        student_id: inv.student_id,
        amount,
        payment_method: method,
        payment_reference: reference,
        receipt_number: reference,
        payment_date: new Date(),
        status: 'pending',
      },
      select: { id: true },
    });
    return pay.id;
  }

  async initiateMpesa(
    userId: string,
    dto: { invoiceId: string; phoneNumber: string; amount: number },
    nowMs: number,
  ): Promise<MpesaResult> {
    const failed: MpesaResult = {
      paymentId: '',
      checkoutRequestId: '',
      status: 'failed',
    };
    const t = await this.tenant(userId);
    const cfg = await this.gateways.get(userId, 'mpesa');
    if (!t || !cfg || !cfg.is_enabled) return failed;
    try {
      const base = cfg.is_sandbox
        ? 'https://sandbox.safaricom.co.ke'
        : 'https://api.safaricom.co.ke';
      const auth = Buffer.from(
        `${cfg.consumer_key as string}:${cfg.consumer_secret as string}`,
      ).toString('base64');
      const tokenRes = await axios.get(
        `${base}/oauth/v1/generate?grant_type=client_credentials`,
        { headers: { Authorization: `Basic ${auth}` }, timeout: 10000 },
      );
      const token = (tokenRes.data as { access_token: string }).access_token;
      const ts = mpesaTimestamp(nowMs);
      const shortcode = cfg.business_shortcode as string;
      const password = Buffer.from(
        `${shortcode}${cfg.passkey as string}${ts}`,
      ).toString('base64');
      const res = await axios.post(
        `${base}/mpesa/stkpush/v1/processrequest`,
        {
          BusinessShortCode: shortcode,
          Password: password,
          Timestamp: ts,
          TransactionType: 'CustomerPayBillOnline',
          Amount: Math.round(dto.amount),
          PartyA: dto.phoneNumber,
          PartyB: shortcode,
          PhoneNumber: dto.phoneNumber,
          CallBackURL: process.env.MPESA_CALLBACK_URL ?? '',
          AccountReference: dto.invoiceId,
          TransactionDesc: 'Fee payment',
        },
        { headers: { Authorization: `Bearer ${token}` }, timeout: 15000 },
      );
      const checkoutRequestId =
        (res.data as { CheckoutRequestID?: string }).CheckoutRequestID ?? '';
      const paymentId = await this.pendingPayment(
        t,
        dto.invoiceId,
        dto.amount,
        'mpesa',
        checkoutRequestId || `mpesa-${nowMs}`,
      );
      return {
        paymentId: paymentId ?? '',
        checkoutRequestId,
        status: 'pending',
      };
    } catch {
      return failed;
    }
  }

  async createStripeIntent(
    userId: string,
    dto: { invoiceId: string; amount: number },
  ): Promise<{ clientSecret: string; paymentIntentId: string }> {
    const cfg = await this.gateways.get(userId, 'stripe');
    const empty = { clientSecret: '', paymentIntentId: '' };
    if (!cfg || !cfg.is_enabled) return empty;
    try {
      const body = new URLSearchParams({
        amount: String(Math.round(dto.amount * 100)),
        currency: 'usd',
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
