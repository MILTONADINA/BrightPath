import {
  ConflictException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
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
import { FinanceGatewaySettingsService } from '../finance/finance-gateway-settings.service';
import { isGatewayReady } from '../finance/finance-gateway-settings.util';
import { resolveSchoolFeeMerchantBinding as bindMerchant } from '../finance/merchant-initiation-binding.guard';
import { InitiateMpesaPaymentDto } from './initiate-mpesa-payment.dto';
import { darajaWholeKesAmount } from './financial-mpesa-amount.helper';
import { requireAdmittedMpesaCallbackUrl } from './financial-mpesa-callback-admission.helper';

@Injectable()
export class FinancialMpesaService {
  private readonly logger = new Logger(FinancialMpesaService.name);

  private readonly mpesaCallbackUrl: string | undefined;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly gateways: FinanceGatewaySettingsService,
  ) {
    this.mpesaCallbackUrl = this.config.get<string>('MPESA_CALLBACK_URL');
  }

  async initiateMpesaPayment(
    tenantId: string,
    userId: string,
    data: InitiateMpesaPaymentDto,
    userRoles: string[] = [],
  ) {
    // Admission first: no admitted callback contract means no gateway read, no
    // row and no Daraja call (feature 55 FR-001); there is no fallback host.
    const callbackUrl = requireAdmittedMpesaCallbackUrl(this.mpesaCallbackUrl);
    const phoneNumber = data.phone_number;
    const requestedAmount = new Prisma.Decimal(data.amount);
    const accountReference = 'BrightPath';
    const transactionDesc = 'Fee Payment';
    const invoiceId = data.invoice_id;

    const darajaWholeKes = darajaWholeKesAmount(requestedAmount);

    // Anchor the charge to a tenant-scoped invoice BEFORE the STK push (require
    // invoice_id, cap at balance, enforce parent ownership, derive student_id).
    const { studentId, organizationId } = await validateMpesaCharge(
      this.prisma,
      tenantId,
      userId,
      userRoles,
      invoiceId,
      requestedAmount,
    );

    // INV-TENANCY-006: every M-Pesa alias resolves the same tenant-owned,
    // encrypted payment_gateway_settings row used by /finance/gateways.
    const gateway = await this.gateways.getForTenant(tenantId, 'mpesa');
    if (!gateway || !gateway.is_enabled || !isGatewayReady('mpesa', gateway)) {
      // FAIL-CLOSED: no STK push occurred, so do NOT insert a payments row.
      this.logger.error(
        'M-Pesa credentials not configured — refusing to record a payment',
      );
      throw new ServiceUnavailableException({
        code: 'MPESA_NOT_CONFIGURED',
        message:
          'M-Pesa is not configured for this tenant. Configure the canonical payment gateway before charging.',
      });
    }

    // R78 idempotency (after the fail-closed gate, before any STK push):
    // re-point a double-tap/replay at the in-flight prompt (helper doc).
    const inFlight = invoiceId
      ? await mpesaInFlightResponse(
          this.prisma,
          tenantId,
          invoiceId,
          requestedAmount,
        )
      : null;
    if (inFlight) return inFlight;
    // FR-014: bind to the school leaf's single verified merchant before any effect.
    const merchant = await bindMerchant(this.prisma, {
      tenantId,
      organizationId: organizationId ?? null,
      gateway: 'mpesa',
      config: gateway,
    });

    const reservation = await reserveInvoicePaymentAttempt(this.prisma, {
      tenantId,
      invoiceId: invoiceId,
      paymentMethod: 'mpesa',
      amount: requestedAmount,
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
        organizationId,
        invoiceId: invoiceId,
        userId,
        amount: requestedAmount,
        phoneNumber,
        accountReference,
        transactionDesc,
        reservationToken: reservation.token,
        merchant,
      });
    } catch (error) {
      await releaseInvoicePaymentAttempt(this.prisma, reservation, 'mpesa');
      throw error;
    }

    let stkResponse;
    try {
      const baseUrl = gateway.is_sandbox
        ? 'https://sandbox.safaricom.co.ke'
        : 'https://api.safaricom.co.ke';
      stkResponse = await requestMpesaStkPush({
        baseUrl,
        consumerKey: gateway.consumer_key as string,
        consumerSecret: gateway.consumer_secret as string,
        passkey: gateway.passkey as string,
        shortcode: gateway.business_shortcode as string,
        callbackUrl,
        amount: darajaWholeKes,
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
