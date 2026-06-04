import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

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
  ) {
    const phoneNumber = data.phone_number as string;
    const amount = data.amount as number;
    const accountReference = (data.account_reference as string) || 'BrightPath';
    const transactionDesc = (data.transaction_desc as string) || 'Fee Payment';
    const invoiceId = data.invoice_id as string | undefined;
    const studentId = data.student_id as string | undefined;

    // Daraja STK Push only accepts whole-unit amounts. Rounding here would push
    // a different value than we persist, so reject non-integers instead.
    if (!Number.isInteger(amount)) {
      throw new BadRequestException(
        `M-Pesa amount must be a whole number. Received: ${amount}`,
      );
    }

    if (!this.mpesaCredentialsPresent) {
      this.logger.warn(
        'M-Pesa credentials not configured — running in simulation mode',
      );
      const simCheckoutId = `sim_${randomUUID().replace(/-/g, '')}`;
      await this.prisma.payments.create({
        data: {
          tenant_id: tenantId,
          student_id: studentId as string,
          amount,
          payment_method: 'mpesa',
          payment_date: new Date(),
          receipt_number: `SIM-${randomUUID().split('-')[0].toUpperCase()}`,
          status: 'pending',
          payment_reference: simCheckoutId,
          invoice_id: invoiceId,
          processed_by: userId,
          notes: 'Simulation — M-Pesa credentials not configured',
        },
      });
      return {
        success: true,
        simulation: true,
        checkout_request_id: simCheckoutId,
        message:
          'M-Pesa payment simulated. Configure MPESA_CONSUMER_KEY for live transactions.',
      };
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

    await this.prisma.payments.create({
      data: {
        tenant_id: tenantId,
        student_id: studentId as string,
        amount,
        payment_method: 'mpesa',
        payment_date: new Date(),
        receipt_number: `MPE-${randomUUID().split('-')[0].toUpperCase()}`,
        status: 'pending',
        payment_reference: stkResponse.CheckoutRequestID,
        invoice_id: invoiceId,
        processed_by: userId,
        notes: `MerchantRequestID: ${stkResponse.MerchantRequestID}`,
      },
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
