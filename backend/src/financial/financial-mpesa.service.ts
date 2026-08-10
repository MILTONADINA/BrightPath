import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { validateMpesaCharge } from './financial-mpesa-charge.guard';
import { persistPendingMpesaPayment } from './financial-mpesa-persist.helper';
import { mpesaInFlightResponse } from './financial-mpesa-idempotency.helper';
import {
  generateMpesaPassword,
  getMpesaAccessToken,
} from './financial-mpesa-daraja.helper';
import {
  releaseInvoicePaymentAttempt,
  reserveInvoicePaymentAttempt,
} from '../finance/pending-payment-idempotency.helper';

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

    // Daraja STK Push only accepts whole-unit amounts; reject non-integers
    // (rounding would push a different value than we persist).
    if (!Number.isInteger(amount)) {
      throw new BadRequestException(
        `M-Pesa amount must be a whole number. Received: ${amount}`,
      );
    }

    // Anchor the charge to a tenant-scoped invoice BEFORE the STK push (require
    // invoice_id, cap at balance, enforce parent ownership, derive student_id).
    const { studentId } = await validateMpesaCharge(
      this.prisma,
      tenantId,
      userId,
      userRoles,
      invoiceId,
      amount,
    );

    if (!this.mpesaCredentialsPresent) {
      // FAIL-CLOSED: no STK push occurred, so do NOT insert a payments row.
      this.logger.error(
        'M-Pesa credentials not configured — refusing to record a payment',
      );
      throw new ServiceUnavailableException({
        code: 'MPESA_NOT_CONFIGURED',
        message:
          'M-Pesa is not configured. Set MPESA_CONSUMER_KEY/SECRET/PASSKEY to enable payments.',
      });
    }

    // R78 idempotency (after the fail-closed gate, before any STK push):
    // re-point a double-tap/replay at the in-flight prompt (helper doc).
    const inFlight = invoiceId
      ? await mpesaInFlightResponse(this.prisma, tenantId, invoiceId, amount)
      : null;
    if (inFlight) return inFlight;

    const reservation = await reserveInvoicePaymentAttempt(this.prisma, {
      tenantId,
      invoiceId: invoiceId!,
      paymentMethod: 'mpesa',
      nowMs: Date.now(),
    });
    if (!reservation) {
      throw new ConflictException('M-Pesa payment already in progress');
    }

    let stkResponse: {
      MerchantRequestID: string;
      CheckoutRequestID: string;
      ResponseCode: string;
      ResponseDescription: string;
      CustomerMessage: string;
    };
    try {
      const accessToken = await getMpesaAccessToken(
        this.mpesaBaseUrl,
        this.mpesaConsumerKey,
        this.mpesaConsumerSecret,
      );
      const { timestamp, password } = generateMpesaPassword(
        this.mpesaShortcode,
        this.mpesaPasskey,
      );
      const res = await fetch(
        `${this.mpesaBaseUrl}/mpesa/stkpush/v1/processrequest`,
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
            TransactionType: 'CustomerPayBillOnline',
            Amount: amount,
            PartyA: phoneNumber,
            PartyB: this.mpesaShortcode,
            PhoneNumber: phoneNumber,
            CallBackURL:
              this.mpesaCallbackUrl || `${this.mpesaBaseUrl}/callback`,
            AccountReference: accountReference,
            TransactionDesc: transactionDesc,
          }),
          signal: AbortSignal.timeout(15000),
        },
      );
      if (!res.ok) {
        throw new Error(
          `M-Pesa STK Push request failed (${res.status}): ${await res.text()}`,
        );
      }
      stkResponse = (await res.json()) as typeof stkResponse;
      if (stkResponse.ResponseCode !== '0') {
        throw new Error(
          `M-Pesa STK Push rejected: ${stkResponse.ResponseDescription}`,
        );
      }
    } catch (error) {
      await releaseInvoicePaymentAttempt(this.prisma, reservation, 'mpesa');
      throw error;
    }

    // R12-05: STK prompt is live; persist the pending row so the webhook can
    // reconcile -> credit the invoice (helper throws 502 on persist failure).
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
