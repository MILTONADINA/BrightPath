import type { PlatformPaymentRuntime } from './platform-payment-contract';
import type { MpesaPlatformCustody } from './mpesa-platform-payment.adapter';
import { equal, refuse } from './platform-payment-helper';

/** The same immutable sandbox/callback contract applies at both entrypoints. */
export function assertMpesaSandboxCustody(
  runtime: PlatformPaymentRuntime,
  custody: MpesaPlatformCustody | null,
): asserts custody is MpesaPlatformCustody {
  if (
    runtime.mode !== 'practice' ||
    !custody ||
    custody.environment !== 'sandbox' ||
    !custody.consumerKey ||
    !custody.consumerSecret ||
    !custody.passkey ||
    !/^\d{5,10}$/.test(custody.shortcode) ||
    custody.callbackSecret.length < 32
  )
    refuse('PROVIDER_NOT_CONFIGURED');
  let url: URL;
  try {
    url = new URL(custody.callbackUrl);
  } catch {
    return refuse('PROVIDER_NOT_CONFIGURED');
  }
  const presented = url.searchParams.get('s');
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    !presented ||
    !equal(presented, custody.callbackSecret)
  )
    refuse('PROVIDER_NOT_CONFIGURED');
}
