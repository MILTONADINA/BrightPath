import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { reserveSubscriptionCollectionInTransaction } from './subscription-collection-reservation.helper';
import {
  handoffMpesaSubscriptionCollection,
  retireSubscriptionCollection,
} from './subscription-collection-lifecycle.helper';
import {
  MpesaSubscriptionDefinitiveRejection,
  MpesaSubscriptionOutcomeUnknown,
  MpesaSubscriptionRequestNotSentError,
  normalizeMpesaSubscriptionPhone,
  requestMpesaSubscriptionCollection,
  resolveMpesaSubscriptionProviderConfig,
} from './subscription-mpesa-provider.helper';
import {
  MPESA_SUBSCRIPTION_CALLBACK_ADMISSION,
  NoAdmittedMpesaSubscriptionCallback,
  type MpesaSubscriptionCallbackAdmission,
} from './subscription-mpesa-callback-admission.helper';

@Injectable()
export class SubscriptionMpesaPaymentService {
  private readonly callbacks: MpesaSubscriptionCallbackAdmission;

  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(MPESA_SUBSCRIPTION_CALLBACK_ADMISSION)
    callbacks?: MpesaSubscriptionCallbackAdmission,
  ) {
    this.callbacks = callbacks ?? new NoAdmittedMpesaSubscriptionCallback();
  }

  async initiate(tenantId: string, invoiceId: string, phoneNumber: string) {
    // No admitted NestJS callback contract (O-55-6): refuse before Daraja is
    // contacted and before any pending row is reserved.
    const config = this.callbacks.admitsCallback()
      ? resolveMpesaSubscriptionProviderConfig(process.env)
      : null;
    if (!config) {
      throw new ServiceUnavailableException({
        code: 'PROVIDER_NOT_CONFIGURED',
        message: 'M-Pesa payment provider is not configured.',
      });
    }
    const reservation = await this.prisma.$transaction(
      (tx) =>
        reserveSubscriptionCollectionInTransaction(
          tx,
          { tenant_id: tenantId, invoice_id: invoiceId },
          'mpesa',
        ),
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    if (reservation.outcome === 'not_found') {
      throw new NotFoundException('Invoice not found');
    }
    if (reservation.outcome === 'not_payable') {
      throw new ConflictException({
        code: 'INVOICE_NOT_PAYABLE',
        message: 'Invoice is not payable',
      });
    }
    if (reservation.outcome === 'currency_not_supported') {
      throw new BadRequestException({
        code: 'CURRENCY_NOT_SUPPORTED',
        message:
          'M-Pesa only supports KES-denominated invoices; use card/Stripe for this invoice.',
      });
    }
    if (reservation.outcome === 'whole_unit_required') {
      throw new BadRequestException({
        code: 'WHOLE_KES_REQUIRED',
        message:
          'M-Pesa requires a whole-KES outstanding balance; use card/Stripe for this invoice.',
      });
    }
    if (
      reservation.outcome === 'in_progress' ||
      reservation.outcome === 'recover' ||
      reservation.outcome === 'resume'
    ) {
      throw new ConflictException({
        code: 'PAYMENT_IN_PROGRESS',
        message:
          'A payment for this invoice is already being processed. Reconcile it before retrying.',
      });
    }

    const identity = {
      paymentId: reservation.payment_id,
      tenantId,
      invoiceId,
      localReference: reservation.payment_reference,
    };
    const units = BigInt(reservation.amount.replace('.', '')) / 100n;
    if (units <= 0n || units > 10000000n) {
      await retireSubscriptionCollection(this.prisma, identity);
      throw new BadRequestException({
        code: 'PROVIDER_AMOUNT_INVALID',
        message: 'M-Pesa amount must be between 1 and 10000000 whole KES',
      });
    }
    const amount = Number(units); // justified: exact whole-KES provider integer proven <= Daraja's 10,000,000 bound.
    let providerResponse;
    try {
      providerResponse = await requestMpesaSubscriptionCollection({
        config,
        identity,
        phoneNumber: normalizeMpesaSubscriptionPhone(phoneNumber),
        amount,
      });
    } catch (error) {
      if (
        error instanceof MpesaSubscriptionRequestNotSentError ||
        error instanceof MpesaSubscriptionDefinitiveRejection
      ) {
        await retireSubscriptionCollection(this.prisma, identity);
        throw new BadGatewayException({
          code: 'PROVIDER_REQUEST_REJECTED',
          message: 'M-Pesa rejected the payment request',
        });
      }
      if (error instanceof MpesaSubscriptionOutcomeUnknown) {
        throw new ServiceUnavailableException({
          code: 'PROVIDER_OUTCOME_UNKNOWN',
          message:
            'M-Pesa may have accepted this payment request. Do not retry while it is being reconciled.',
        });
      }
      throw error;
    }
    await handoffMpesaSubscriptionCollection(
      this.prisma,
      identity,
      providerResponse.CheckoutRequestID,
    );
    return {
      success: true as const,
      checkout_request_id: providerResponse.CheckoutRequestID,
      merchant_request_id: providerResponse.MerchantRequestID,
      message: providerResponse.CustomerMessage,
    };
  }
}
