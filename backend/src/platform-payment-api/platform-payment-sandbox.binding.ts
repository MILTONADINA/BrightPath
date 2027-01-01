/**
 * Feature 93 R-10: the provider binding of a practice host. Sandbox only, off
 * unless asked for, and never in a release-restricted runtime. The adapters
 * refuse a live key or a missing part on every use.
 */
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import { MpesaPlatformCallbackIntake } from '../platform-payments/mpesa-platform-callback';
import { MpesaPlatformPaymentAdapter } from '../platform-payments/mpesa-platform-payment.adapter';
import { MpesaSandboxSubscriptionInitiation } from '../platform-payments/mpesa-sandbox-subscription';
import { PlatformPaymentJournalLedger } from '../platform-payments/platform-payment-ledger';
import { PlatformPaymentHttpTransport } from '../platform-payments/platform-payment-transport';
import { StripePlatformPaymentAdapter } from '../platform-payments/stripe-platform-payment.adapter';
import { StripeSandboxSubscriptionInitiation } from '../platform-payments/stripe-sandbox-subscription';
import {
  UNBOUND_PLATFORM_PAYMENT_PROVIDERS,
  type PlatformPaymentProviderBinding,
} from './platform-payment-api.ports';

export function platformPaymentSandboxBinding(
  env: Readonly<Record<string, string | undefined>>,
): PlatformPaymentProviderBinding {
  if (
    env.PLATFORM_PAYMENT_SANDBOX !== 'true' ||
    isReleaseRestrictedRuntime(env)
  )
    return UNBOUND_PLATFORM_PAYMENT_PROVIDERS;
  const read = (name: string) => env[`PLATFORM_${name}`] ?? '';
  const stripeCustody = {
    merchant: read('STRIPE_SANDBOX_ACCOUNT'),
    secretKey: read('STRIPE_SANDBOX_SECRET_KEY'),
    webhookSecret: read('STRIPE_SANDBOX_WEBHOOK_SECRET'),
  };
  const mpesaCustody = {
    consumerKey: read('MPESA_SANDBOX_CONSUMER_KEY'),
    consumerSecret: read('MPESA_SANDBOX_CONSUMER_SECRET'),
    passkey: read('MPESA_SANDBOX_PASSKEY'),
    shortcode: read('MPESA_SANDBOX_SHORTCODE'),
    environment: 'sandbox' as const,
    callbackSecret: read('MPESA_SANDBOX_CALLBACK_SECRET'),
    callbackUrl: read('MPESA_SANDBOX_CALLBACK_URL'),
  };
  return (stores) => {
    const runtime = { mode: 'practice' as const, now: () => new Date() };
    const transport = new PlatformPaymentHttpTransport();
    const ledger = new PlatformPaymentJournalLedger(stores.journal, runtime);
    const card = new StripeSandboxSubscriptionInitiation(
      runtime,
      stripeCustody,
      read('STRIPE_SANDBOX_PUBLISHABLE_KEY'),
      stores.quotes,
      stores.journal,
      transport,
    );
    const mobile = new MpesaPlatformPaymentAdapter(
      runtime,
      mpesaCustody,
      new MpesaSandboxSubscriptionInitiation(
        runtime,
        mpesaCustody,
        stores.quotes,
        stores.journal,
      ),
      transport,
    );
    return {
      runtime,
      providers: [
        new StripePlatformPaymentAdapter(
          runtime,
          stripeCustody,
          card,
          transport,
        ),
        mobile,
      ],
      mpesaCallbacks: new MpesaPlatformCallbackIntake(
        runtime,
        mobile,
        ledger,
        stores.receipts,
      ),
      cardCheckout: card,
    };
  };
}
