import {
  BadGatewayException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { exactStripeChargeAmount } from './stripe-currency-amount.helper';
import { resolvePlatformStripeConfiguration } from './platform-stripe-configuration.helper';
import {
  handoffStripeSubscriptionCollection,
  retireSubscriptionCollection,
} from './subscription-collection-lifecycle.helper';
import {
  createStripeSubscriptionIntent,
  DefinitiveStripeSubscriptionRejection,
  recoverStripeSubscriptionIntent,
  StripeSubscriptionTerms,
  UnknownStripeSubscriptionOutcome,
} from './subscription-stripe-provider.helper';
import { StripeSettlementService } from './stripe-settlement.service';
import {
  StripeSubscriptionSourceStatus,
  StripeSubscriptionTargetStatus,
} from './dto/stripe-settlement.dto';

@Injectable()
export class SubscriptionStripePaymentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settlement: StripeSettlementService,
  ) {}

  async initiate(tenantId: string, invoiceId: string) {
    const configuration = resolvePlatformStripeConfiguration(process.env);
    if (!configuration) {
      throw new ServiceUnavailableException({
        code: 'PROVIDER_NOT_CONFIGURED',
        message: 'Stripe payment provider is not configured safely.',
      });
    }
    const { secretKey, livemode } = configuration;
    const reservation = await this.settlement.reserveSubscription({
      invoice_id: invoiceId,
      tenant_id: tenantId,
    });
    if (reservation.outcome === 'not_found') {
      throw new NotFoundException('Invoice not found');
    }
    if (reservation.outcome === 'not_payable') {
      throw new ConflictException({
        code: 'INVOICE_NOT_PAYABLE',
        message: 'Invoice is not payable',
      });
    }
    if (
      reservation.outcome === 'in_progress' ||
      reservation.outcome === 'currency_not_supported' ||
      reservation.outcome === 'whole_unit_required'
    ) {
      throw new ConflictException({
        code: 'PAYMENT_IN_PROGRESS',
        message:
          'Another payment provider already reserved this invoice. Complete or cancel it before retrying.',
      });
    }

    const charge = exactStripeChargeAmount(
      reservation.amount,
      reservation.currency,
    );
    const identity = {
      paymentId: reservation.payment_id,
      tenantId,
      invoiceId,
      localReference: reservation.payment_reference,
    };
    if (!charge) {
      if (reservation.outcome === 'reserved') {
        await retireSubscriptionCollection(this.prisma, identity);
      }
      throw new UnprocessableEntityException({
        code: 'PROVIDER_AMOUNT_INVALID',
        message: 'Invoice amount cannot be represented by Stripe',
      });
    }
    const terms: StripeSubscriptionTerms = {
      secretKey,
      livemode,
      amountMinor: charge.minorUnit,
      currency: reservation.currency,
      tenantId,
      invoiceId,
      paymentId: reservation.payment_id,
    };

    if (reservation.outcome === 'recover') {
      const recovered = await this.recover(
        terms,
        reservation.payment_reference,
        reservation.amount,
      );
      return {
        success: true as const,
        payment_intent_id: recovered.id,
        client_secret: recovered.clientSecret as string,
        publishable_key: configuration.publishableKey,
      };
    }

    let intent;
    try {
      intent = await createStripeSubscriptionIntent(
        terms,
        reservation.reservation_key,
      );
    } catch (error) {
      if (
        error instanceof DefinitiveStripeSubscriptionRejection &&
        reservation.outcome === 'reserved'
      ) {
        await retireSubscriptionCollection(this.prisma, identity);
        throw new BadGatewayException({
          code: 'PROVIDER_REQUEST_REJECTED',
          message: 'Stripe rejected the payment intent request',
        });
      }
      this.throwUnknown(error);
    }
    await handoffStripeSubscriptionCollection(this.prisma, identity, intent.id);
    return {
      success: true as const,
      payment_intent_id: intent.id,
      client_secret: intent.clientSecret as string,
      publishable_key: configuration.publishableKey,
    };
  }

  private async recover(
    terms: StripeSubscriptionTerms,
    paymentIntentId: string,
    amount: string,
  ) {
    let intent;
    try {
      intent = await recoverStripeSubscriptionIntent(terms, paymentIntentId);
    } catch (error) {
      this.throwUnknown(error);
    }
    if (intent.status === 'canceled') {
      const reconciliation = await this.settlement.reconcileSubscription({
        tenant_id: terms.tenantId,
        payment_reference: paymentIntentId,
        from_status: StripeSubscriptionSourceStatus.PENDING,
        status: StripeSubscriptionTargetStatus.CANCELLED,
        provider_amount: amount,
        provider_currency: terms.currency,
        provider_livemode: terms.livemode,
        provider_source: 'platform',
      });
      if (!reconciliation.applied) {
        throw new ServiceUnavailableException({
          code: 'PAYMENT_RECONCILIATION_UNCERTAIN',
          message:
            'The canceled payment intent could not be reconciled. Do not retry yet.',
        });
      }
      throw new ConflictException({
        code: 'PAYMENT_INTENT_CANCELED_RETRY',
        message:
          'The prior payment intent was canceled; retry to create a new one',
      });
    }
    if (!intent.clientSecret) this.throwUnknown();
    return intent;
  }

  private throwUnknown(error?: unknown): never {
    if (
      error instanceof Error &&
      !(error instanceof UnknownStripeSubscriptionOutcome)
    ) {
      throw error;
    }
    throw new ServiceUnavailableException({
      code: 'PROVIDER_OUTCOME_UNKNOWN',
      message:
        'Stripe may have accepted this payment request. Do not retry while it is being reconciled.',
    });
  }
}
