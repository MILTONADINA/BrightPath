import { resolvePlatformStripeConfiguration } from './platform-stripe-configuration.helper';

describe('platform Stripe configuration', () => {
  it.each([
    ['test', 'sk_test_server', 'pk_test_browser', false],
    ['live', 'sk_live_server', 'pk_live_browser', true],
  ])(
    'accepts one complete %s-mode server and browser key pair',
    (_mode, secret, publishable, livemode) => {
      expect(
        resolvePlatformStripeConfiguration({
          STRIPE_SECRET_KEY: secret,
          STRIPE_PUBLISHABLE_KEY: publishable,
        }),
      ).toEqual({
        secretKey: secret,
        publishableKey: publishable,
        livemode,
      });
    },
  );

  it.each([
    [{ STRIPE_SECRET_KEY: 'sk_test_server' }],
    [{ STRIPE_PUBLISHABLE_KEY: 'pk_test_browser' }],
    [
      {
        STRIPE_SECRET_KEY: 'sk_live_server',
        STRIPE_PUBLISHABLE_KEY: 'pk_test_browser',
      },
    ],
    [
      {
        STRIPE_SECRET_KEY: 'rk_live_server',
        STRIPE_PUBLISHABLE_KEY: 'pk_live_browser',
      },
    ],
    [
      {
        STRIPE_SECRET_KEY: 'sk_live_ser ver',
        STRIPE_PUBLISHABLE_KEY: 'pk_live_browser',
      },
    ],
  ])('rejects incomplete, malformed, or mode-inconsistent keys', (env) => {
    expect(resolvePlatformStripeConfiguration(env)).toBeNull();
  });
});
