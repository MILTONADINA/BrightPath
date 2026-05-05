import { Injectable, Logger } from '@nestjs/common';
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
          notes: 'Simulation — M-Pesa credentials not configured' as
            | string
            | undefined,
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
      Amount: Math.round(amount),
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
        notes: `MerchantRequestID: ${stkResponse.MerchantRequestID}` as
          | string
          | undefined,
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

  async checkMpesaStatus(tenantId: string, checkoutRequestId: string) {
    const payment = await this.prisma.payments.findFirst({
      where: { payment_reference: checkoutRequestId, tenant_id: tenantId },
      select: {
        id: true,
        status: true,
        payment_reference: true,
        amount: true,
        currency: true,
        receipt_number: true,
        updated_at: true,
        metadata: true,
        invoice_id: true,
      },
    });

    if (!payment) return { status: 'NOT_FOUND', checkoutRequestId };

    if (this.mpesaCredentialsPresent && payment.status === 'pending') {
      try {
        const accessToken = await this.getMpesaAccessToken();
        const { timestamp, password } = this.generateMpesaPassword();
        const queryRes = await fetch(
          `${this.mpesaBaseUrl}/mpesa/stkpushquery/v1/query`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify({
              BusinessShortCode: this.mpesaShortcode,
              Password: password,
              Timestamp: timestamp,
              CheckoutRequestID: checkoutRequestId,
            }),
          },
        );

        if (queryRes.ok) {
          const queryData = (await queryRes.json()) as {
            ResultCode: string;
            ResultDesc: string;
          };
          const newStatus: string =
            queryData.ResultCode === '0' ? 'completed' : 'failed';

          if (newStatus !== payment.status) {
            await this.prisma.payments.update({
              where: { id: payment.id },
              data: {
                status: newStatus,
                notes: `Daraja result: ${queryData.ResultDesc}`,
                updated_at: new Date(),
              },
            });

            if (newStatus === 'completed' && payment.invoice_id) {
              const invoice = await this.prisma.invoices.findFirst({
                where: { id: payment.invoice_id, tenant_id: tenantId },
              });
              if (invoice) {
                const newPaid =
                  (Number(invoice.amount_paid) || 0) + Number(payment.amount);
                const invoiceStatus =
                  newPaid >= (Number(invoice.total_amount) || 0)
                    ? 'paid'
                    : 'partial';
                await this.prisma.invoices.update({
                  where: { id: invoice.id },
                  data: {
                    amount_paid: newPaid,
                    status: invoiceStatus,
                    updated_at: new Date(),
                  },
                });
              }
            }

            return {
              id: payment.id,
              status: newStatus,
              checkoutRequestId: payment.payment_reference,
              amount: payment.amount,
              currency: payment.currency,
              receipt_number: payment.receipt_number,
              updated_at: new Date(),
              daraja_result: queryData.ResultDesc,
            };
          }
        }
      } catch (err) {
        this.logger.error(
          `Failed to query M-Pesa status for ${checkoutRequestId}: ${(err as Error).message}`,
        );
      }
    }

    return {
      id: payment.id,
      status: payment.status,
      checkoutRequestId: payment.payment_reference,
      amount: payment.amount,
      currency: payment.currency,
      receipt_number: payment.receipt_number,
      updated_at: payment.updated_at,
    };
  }
}
