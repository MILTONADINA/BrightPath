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
import { mpesaInFlightResponse } from './financial-mpesa-idempotency.helper';
import {
  createMpesaInitiationAttempt,
  discardMpesaInitiationAttempt,
  finalizeMpesaInitiationAttempt,
  markMpesaInitiationUnknown,
  MpesaDefinitiveRejectionError,
  MpesaInitiationAttempt,
  MpesaRequestNotSentError,
  requestMpesaStkPush,
} from './financial-mpesa-initiation.helper';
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

    let attempt: MpesaInitiationAttempt;
    try {
      attempt = await createMpesaInitiationAttempt(this.prisma, {
        tenantId,
        studentId,
        invoiceId: invoiceId!,
        userId,
        amount,
        phoneNumber,
        accountReference,
        transactionDesc,
        reservationToken: reservation.token,
      });
    } catch (error) {
      await releaseInvoicePaymentAttempt(this.prisma, reservation, 'mpesa');
      throw error;
    }

    let stkResponse;
    try {
      stkResponse = await requestMpesaStkPush({
        baseUrl: this.mpesaBaseUrl,
        consumerKey: this.mpesaConsumerKey!,
        consumerSecret: this.mpesaConsumerSecret!,
        passkey: this.mpesaPasskey!,
        shortcode: this.mpesaShortcode,
        callbackUrl: this.mpesaCallbackUrl || `${this.mpesaBaseUrl}/callback`,
        amount,
        phoneNumber,
        accountReference,
        transactionDesc,
      });
    } catch (error) {
      if (
        error instanceof MpesaRequestNotSentError ||
        error instanceof MpesaDefinitiveRejectionError
      ) {
        await discardMpesaInitiationAttempt(this.prisma, tenantId, attempt);
        await releaseInvoicePaymentAttempt(this.prisma, reservation, 'mpesa');
      } else {
        await markMpesaInitiationUnknown(
          this.prisma,
          this.logger,
          tenantId,
          attempt,
          error,
        );
      }
      throw error;
    }

    await finalizeMpesaInitiationAttempt(
      this.prisma,
      tenantId,
      attempt,
      stkResponse,
    );

    return {
      success: true,
      simulation: false,
      checkout_request_id: stkResponse.CheckoutRequestID,
      merchant_request_id: stkResponse.MerchantRequestID,
      message: stkResponse.CustomerMessage,
    };
  }
}
