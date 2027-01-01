/**
 * P8-70, P8-71 (feature 93 R-10): the sandbox providers are bound only in a
 * practice runtime that asks for them. No provider is contacted here.
 */
import { MemoryPlatformStores } from './platform-payment-api.spec-helper';
import { platformPaymentSandboxBinding } from './platform-payment-sandbox.binding';

const practice = {
  NODE_ENV: 'test',
  PLATFORM_PAYMENT_SANDBOX: 'true',
  PLATFORM_STRIPE_SANDBOX_ACCOUNT: 'acct_fixture1',
  PLATFORM_STRIPE_SANDBOX_SECRET_KEY: ['sk', 'test', 'fixture'].join('_'),
  PLATFORM_STRIPE_SANDBOX_WEBHOOK_SECRET: ['whsec', 'fixture'].join('_'),
  PLATFORM_STRIPE_SANDBOX_PUBLISHABLE_KEY: ['pk', 'test', 'fixture'].join('_'),
  PLATFORM_MPESA_SANDBOX_CONSUMER_KEY: 'fixture-key',
  PLATFORM_MPESA_SANDBOX_CONSUMER_SECRET: 'fixture-value',
  PLATFORM_MPESA_SANDBOX_PASSKEY: 'fixture-pass',
  PLATFORM_MPESA_SANDBOX_SHORTCODE: '174379',
  PLATFORM_MPESA_SANDBOX_CALLBACK_SECRET: 'c'.repeat(32),
  PLATFORM_MPESA_SANDBOX_CALLBACK_URL: `https://example.test/cb?s=${'c'.repeat(32)}`,
};

const bind = (env: Record<string, string | undefined>) =>
  platformPaymentSandboxBinding(env)(new MemoryPlatformStores());

describe('R-10 sandbox provider binding', () => {
  it('binds both sandbox providers and the callback intake', () => {
    const bound = bind(practice);
    expect(bound.runtime.mode).toBe('practice');
    expect(bound.providers.map((p) => p.id)).toEqual(['stripe', 'mpesa']);
    for (const provider of bound.providers)
      expect(() => provider.assertConfigured()).not.toThrow();
    expect(bound.mpesaCallbacks).toBeDefined();
    expect(bound.cardCheckout).toBeDefined();
  });

  it.each<[string, Record<string, string | undefined>]>([
    ['a production runtime', { NODE_ENV: 'production' }],
    ['an absent NODE_ENV', { NODE_ENV: undefined }],
    ['a hosted runtime', { VERCEL: '1' }],
    ['no opt-in', { PLATFORM_PAYMENT_SANDBOX: undefined }],
    ['an opt-in that is not exactly true', { PLATFORM_PAYMENT_SANDBOX: '1' }],
  ])('binds nothing in %s', (_name, change) => {
    const bound = bind({ ...practice, ...change });
    expect([bound.runtime.mode, bound.providers]).toEqual(['release', []]);
  });

  it('refuses a live card key and a missing M-Pesa secret', () => {
    const bound = bind({
      ...practice,
      PLATFORM_STRIPE_SANDBOX_SECRET_KEY: ['sk', 'live', 'fixture'].join('_'),
      PLATFORM_MPESA_SANDBOX_PASSKEY: undefined,
    });
    for (const provider of bound.providers)
      expect(() => provider.assertConfigured()).toThrow(
        'PROVIDER_NOT_CONFIGURED',
      );
  });
});
