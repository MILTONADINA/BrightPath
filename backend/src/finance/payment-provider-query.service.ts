import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ProviderConfig,
  ProviderObservation,
  queryAirtelWithConfig,
  queryMpesaWithConfig,
  queryMtnWithConfig,
  queryStripeWithConfig,
} from './payment-provider-query-http.helper';
import {
  isAirtelPaymentMethod,
  isMtnPaymentMethod,
} from './payment-method-aliases';

@Injectable()
export class PaymentProviderQueryService {
  private readonly logger = new Logger(PaymentProviderQueryService.name);

  constructor(private readonly config: ConfigService) {}

  async queryProviderStatus(
    method: string | null,
    reference: string | null,
    tenantConfig?: ProviderConfig | null,
  ): Promise<ProviderObservation> {
    if (!reference) return { status: 'unknown', provider_reference: null };
    const m = (method || '').toLowerCase();

    try {
      // A supplied config (including null) marks a tenant-owned fee payment.
      // Never fall back to global credentials for that path: querying another
      // merchant account would falsely park collected money as unknown.
      if (tenantConfig !== undefined) {
        if (!tenantConfig || tenantConfig.is_enabled !== true) {
          return { status: 'unknown', provider_reference: reference };
        }
        if (m === 'mpesa') {
          return await queryMpesaWithConfig(reference, tenantConfig);
        }
        if (isMtnPaymentMethod(m)) {
          return await queryMtnWithConfig(reference, tenantConfig);
        }
        if (isAirtelPaymentMethod(m)) {
          return await queryAirtelWithConfig(reference, tenantConfig);
        }
        if (m === 'stripe') {
          return await queryStripeWithConfig(reference, tenantConfig, 'tenant');
        }
        return { status: 'unknown', provider_reference: reference };
      }

      if (m === 'mpesa') {
        return await this.queryMpesaStatus(reference);
      }
      if (isMtnPaymentMethod(m)) {
        return await this.queryMtnStatus(reference);
      }
      if (isAirtelPaymentMethod(m)) {
        return await this.queryAirtelStatus(reference);
      }
      if (m === 'card') {
        return await queryStripeWithConfig(
          reference,
          { secret_key: this.config.get<string>('STRIPE_SECRET_KEY') },
          'platform',
        );
      }
    } catch (e) {
      this.logger.warn(
        `Provider status query failed for ${m}/${reference}: ${String(e)}`,
      );
    }

    return { status: 'unknown', provider_reference: reference };
  }

  async queryMpesaStatus(
    checkoutRequestId: string,
  ): Promise<ProviderObservation> {
    return queryMpesaWithConfig(checkoutRequestId, {
      consumer_key: this.config.get<string>('MPESA_CONSUMER_KEY'),
      consumer_secret: this.config.get<string>('MPESA_CONSUMER_SECRET'),
      environment: this.config.get<string>('MPESA_ENVIRONMENT', 'sandbox'),
      business_shortcode: this.config.get<string>('MPESA_SHORTCODE', '174379'),
      passkey: this.config.get<string>('MPESA_PASSKEY', ''),
    });
  }

  async queryMtnStatus(referenceId: string): Promise<ProviderObservation> {
    return queryMtnWithConfig(referenceId, {
      api_user: this.config.get<string>('MTN_API_USER'),
      api_key: this.config.get<string>('MTN_API_KEY'),
      subscription_key:
        this.config.get<string>('MTN_SUBSCRIPTION_KEY') ??
        this.config.get<string>('MTN_COLLECTION_SUBSCRIPTION_KEY'),
      environment:
        this.config.get<string>('MTN_ENVIRONMENT') ??
        this.config.get<string>('MTN_TARGET_ENVIRONMENT', 'sandbox'),
    });
  }

  async queryAirtelStatus(transactionId: string): Promise<ProviderObservation> {
    return queryAirtelWithConfig(transactionId, {
      client_id: this.config.get<string>('AIRTEL_CLIENT_ID'),
      client_secret: this.config.get<string>('AIRTEL_CLIENT_SECRET'),
      environment: this.config.get<string>('AIRTEL_ENVIRONMENT', 'sandbox'),
      country: 'KE',
      currency: 'KES',
    });
  }
}
