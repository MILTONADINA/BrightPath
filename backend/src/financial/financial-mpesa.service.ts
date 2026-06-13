import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { validateMpesaCharge } from './financial-mpesa-charge.guard';
import { persistPendingMpesaPayment } from './financial-mpesa-persist.helper';

@Injectable()
export class FinancialMpesaService {
  private readonly logger = new Logger(FinancialMpesaService.name);

  private readonly mpesaConsumerKey: string | undefined;
  private readonly mpesaConsumerSecret: string | undefined;
  private readonly mpesaPasskey: string | undefined;
  private readonly mpesaShortcode: string;
  private readonly mpesaCallbackUrl: string | undefined;
  private readonly mpesaBaseUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    this.mpesaConsumerKey = this.config.get<string>('MPESA_CONSUMER_KEY');
    this.mpesaConsumerSecret = this.config.get<string>('MPESA_CONSUMER_SECRET');
    this.mpesaPasskey = this.config.get<string>('MPESA_PASSKEY');
    this.mpesaShortcode =
      this.config.get<string>('MPESA_SHORTCODE') || '174379';
    this.mpesaCallbackUrl = this.config.get<string>('MPESA_CALLBACK_URL');
    this.mpesaBaseUrl =
      (this.config.get<string>('MPESA_ENVIRONMENT') || 'sandbox') ===
      'production'
        ? 'https://api.safaricom.co.ke'
        : 'https://sandbox.safaricom.co.ke';
  }

  private get mpesaCredentialsPresent(): boolean {
    return !!(
      this.mpesaConsumerKey &&
      this.mpesaConsumerSecret &&
      this.mpesaPasskey
    );
  }

  private async getMpesaAccessToken(): Promise<string> {
    const credentials = Buffer.from(
      `${this.mpesaConsumerKey}:${this.mpesaConsumerSecret}`,
    ).toString('base64');
    const res = await fetch(
      `${this.mpesaBaseUrl}/oauth/v1/generate?grant_type=client_credentials`,
      {
        method: 'GET',
        headers: { Authorization: `Basic ${credentials}` },
      },
    );
    if (!res.ok) {
      const body = await res.text();
      throw new Error(
        `M-Pesa OAuth token request failed (${res.status}): ${body}`,
      );
    }
    const json = (await res.json()) as { access_token: string };
    return json.access_token;
  }

  private generateMpesaPassword(): { timestamp: string; password: string } {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const timestamp =
      `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}` +
      `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    const password = Buffer.from(
      `${this.mpesaShortcode}${this.mpesaPasskey}${timestamp}`,
    ).toString('base64');
    return { timestamp, password };
  }

  async initiateMpesaPayment(
    tenantId: string,
    userId: string,
    data: Record<string, unknown>,
    userRoles: string[] = [],
  ) {
    const phoneNumber = data.phone_number as string;
    const amount = data.amount as number;
    const accountReference = (data.account_reference as string) || 'BrightPath';
    const transactionDesc = (data.transaction_desc as string) || 'Fee Payment';
    const invoiceId = data.invoice_id as string | undefined;

    // Daraja STK Push only accepts whole-unit amounts. Rounding here would push
    // a different value than we persist, so reject non-integers instead.
    if (!Number.isInteger(amount)) {
      throw new BadRequestException(
        `M-Pesa amount must be a whole number. Received: ${amount}`,
      );
    }

    // Anchor the charge to a tenant-scoped invoice BEFORE the STK push: require
    // invoice_id, cap amount at the balance, enforce parent ownership, derive
    // student_id from the invoice (never the client). Mirrors finance-momo.
    const { studentId } = await validateMpesaCharge(
      this.prisma,
      tenantId,
      userId,
      userRoles,
      invoiceId,
      amount,
    );

    if (!this.mpesaCredentialsPresent) {
      // FAIL-CLOSED: no STK push occurred, so we must NOT insert a payments row
      // that pollutes finance reports. Mirror FinanceGatewayPayments — fail loud.
      this.logger.error(
        'M-Pesa credentials not configured — refusing to record a payment',
      );
      throw new ServiceUnavailableException({
        code: 'MPESA_NOT_CONFIGURED',
        message:
          'M-Pesa is not configured. Set MPESA_CONSUMER_KEY/SECRET/PASSKEY to enable payments.',
      });
    }

    const accessToken = await this.getMpesaAccessToken();
    const { timestamp, password } = this.generateMpesaPassword();

    const stkPayload = {
      BusinessShortCode: this.mpesaShortcode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: 'CustomerPayBillOnline',
      Amount: amount,
      PartyA: phoneNumber,
      PartyB: this.mpesaShortcode,
      PhoneNumber: phoneNumber,
      CallBackURL: this.mpesaCallbackUrl || `${this.mpesaBaseUrl}/callback`,
      AccountReference: accountReference,
      TransactionDesc: transactionDesc,
    };

    const res = await fetch(
      `${this.mpesaBaseUrl}/mpesa/stkpush/v1/processrequest`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(stkPayload),
      },
    );

    if (!res.ok) {
      const body = await res.text();
      throw new Error(
        `M-Pesa STK Push request failed (${res.status}): ${body}`,
      );
    }

    const stkResponse = (await res.json()) as {
      MerchantRequestID: string;
      CheckoutRequestID: string;
      ResponseCode: string;
      ResponseDescription: string;
      CustomerMessage: string;
    };

    if (stkResponse.ResponseCode !== '0') {
      throw new Error(
        `M-Pesa STK Push rejected: ${stkResponse.ResponseDescription}`,
      );
    }

    // R12-05: the STK prompt is now live on the parent's phone. Persist the
    // pending payments row (keyed by CheckoutRequestID) so the mpesa-webhook can
    // reconcile the charge -> credit the invoice. A persist failure here orphans
    // a real charge, so the helper logs it + throws 502 PAYMENT_GATEWAY_ERROR
    // instead of a silent 500. Mirrors finance-momo.service.ts L114-151.
    await persistPendingMpesaPayment(this.prisma, this.logger, {
      tenantId,
      studentId,
      amount,
      invoiceId,
      userId,
      checkoutRequestId: stkResponse.CheckoutRequestID,
      merchantRequestId: stkResponse.MerchantRequestID,
    });

    return {
      success: true,
      simulation: false,
      checkout_request_id: stkResponse.CheckoutRequestID,
      merchant_request_id: stkResponse.MerchantRequestID,
      message: stkResponse.CustomerMessage,
    };
  }
}
