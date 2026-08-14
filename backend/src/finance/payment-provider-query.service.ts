import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ProviderConfig,
  ProviderStatus,
  queryAirtelWithConfig,
  queryMpesaWithConfig,
  queryMtnWithConfig,
  queryStripeWithConfig,
} from './payment-provider-query-http.helper';

@Injectable()
export class PaymentProviderQueryService {
  private readonly logger = new Logger(PaymentProviderQueryService.name);

  constructor(private readonly config: ConfigService) {}

  async queryProviderStatus(
    method: string | null,
    reference: string | null,
    tenantConfig?: ProviderConfig | null,
  ): Promise<ProviderStatus> {
    if (!reference) return 'unknown';
    const m = (method || '').toLowerCase();

    try {
      // A supplied config (including null) marks a tenant-owned fee payment.
      // Never fall back to global credentials for that path: querying another
      // merchant account would falsely park collected money as unknown.
      if (tenantConfig !== undefined) {
        if (!tenantConfig || tenantConfig.is_enabled !== true) return 'unknown';
        if (m.includes('mpesa') || m.includes('m-pesa')) {
          return await queryMpesaWithConfig(reference, tenantConfig);
        }
        if (m.includes('mtn') || m.includes('momo')) {
          return await queryMtnWithConfig(reference, tenantConfig);
        }
        if (m.includes('airtel')) {
          return await queryAirtelWithConfig(reference, tenantConfig);
        }
        if (m.includes('stripe') || m === 'card') {
          return await queryStripeWithConfig(reference, tenantConfig);
        }
        return 'unknown';
      }

      if (m.includes('mpesa') || m.includes('m-pesa')) {
        return await this.queryMpesaStatus(reference);
      }
      if (m.includes('mtn') || m.includes('momo')) {
        return await this.queryMtnStatus(reference);
      }
      if (m.includes('airtel')) {
        return await this.queryAirtelStatus(reference);
      }
      if (m.includes('stripe') || m === 'card') {
        return await queryStripeWithConfig(reference, {
          secret_key: this.config.get<string>('STRIPE_SECRET_KEY'),
        });
      }
    } catch (e) {
      this.logger.warn(
        `Provider status query failed for ${m}/${reference}: ${String(e)}`,
      );
    }

    return 'unknown';
  }

  async queryMpesaStatus(checkoutRequestId: string): Promise<ProviderStatus> {
    return queryMpesaWithConfig(checkoutRequestId, {
      consumer_key: this.config.get<string>('MPESA_CONSUMER_KEY'),
      consumer_secret: this.config.get<string>('MPESA_CONSUMER_SECRET'),
      environment: this.config.get<string>('MPESA_ENVIRONMENT', 'sandbox'),
      business_shortcode: this.config.get<string>('MPESA_SHORTCODE', '174379'),
      passkey: this.config.get<string>('MPESA_PASSKEY', ''),
    });
  }

  async queryMtnStatus(referenceId: string): Promise<ProviderStatus> {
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

  async queryAirtelStatus(transactionId: string): Promise<ProviderStatus> {
    return queryAirtelWithConfig(transactionId, {
      client_id: this.config.get<string>('AIRTEL_CLIENT_ID'),
      client_secret: this.config.get<string>('AIRTEL_CLIENT_SECRET'),
      environment: this.config.get<string>('AIRTEL_ENVIRONMENT', 'sandbox'),
      country: 'KE',
      currency: 'KES',
    });
  }
}
