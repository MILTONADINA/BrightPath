import { Injectable } from '@nestjs/common';
import { resolvePlatformStripeConfiguration } from '../finance/platform-stripe-configuration.helper';

export interface PublicStripeSettings {
  enabled: boolean;
  publishable_key: string;
}

/**
 * Exposes ONLY the platform's SaaS-subscription Stripe *publishable* key and
 * an `enabled` flag. The publishable key is public by design (it ships in the
 * browser to mount Stripe Elements), so this is safe to return to any
 * authenticated user — in particular the onboarding tenant admin who has not
 * yet been granted PLATFORM_ADMIN but still needs to initialise the card
 * payment flow. NEVER returns the secret key or webhook secret.
 */
@Injectable()
export class PlatformPublicSettingsService {
  getStripeSettings(): PublicStripeSettings {
    const configuration = resolvePlatformStripeConfiguration(process.env);
    return {
      enabled: configuration !== null,
      publishable_key: configuration?.publishableKey ?? '',
    };
  }
}
