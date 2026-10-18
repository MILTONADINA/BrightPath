import { PlatformPublicSettingsService } from './platform-public-settings.service';

describe('PlatformPublicSettingsService', () => {
  const service = new PlatformPublicSettingsService();
  const ORIGINAL = {
    pk: process.env.STRIPE_PUBLISHABLE_KEY,
    sk: process.env.STRIPE_SECRET_KEY,
  };
  const FAKE_SECRET = 'sk_live_server-value';

  afterEach(() => {
    if (ORIGINAL.pk === undefined) delete process.env.STRIPE_PUBLISHABLE_KEY;
    else process.env.STRIPE_PUBLISHABLE_KEY = ORIGINAL.pk;
    if (ORIGINAL.sk === undefined) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = ORIGINAL.sk;
  });

  it('exposes the configured publishable key only for a coherent key pair', () => {
    process.env.STRIPE_PUBLISHABLE_KEY = 'pk_live_xyz';
    process.env.STRIPE_SECRET_KEY = FAKE_SECRET;
    expect(service.getStripeSettings()).toEqual({
      enabled: true,
      publishable_key: 'pk_live_xyz',
    });
  });

  it('returns no fabricated key when Stripe is absent', () => {
    delete process.env.STRIPE_PUBLISHABLE_KEY;
    delete process.env.STRIPE_SECRET_KEY;
    expect(service.getStripeSettings()).toEqual({
      enabled: false,
      publishable_key: '',
    });
  });

  it.each([
    ['missing server key', undefined, 'pk_live_browser'],
    ['missing browser key', 'sk_live_server', undefined],
    ['mixed modes', 'sk_live_server', 'pk_test_browser'],
  ])('fails closed for %s', (_case, secret, publishable) => {
    if (secret === undefined) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = secret;
    if (publishable === undefined) delete process.env.STRIPE_PUBLISHABLE_KEY;
    else process.env.STRIPE_PUBLISHABLE_KEY = publishable;

    expect(service.getStripeSettings()).toEqual({
      enabled: false,
      publishable_key: '',
    });
  });

  it('never returns the secret key', () => {
    process.env.STRIPE_SECRET_KEY = FAKE_SECRET;
    const result = service.getStripeSettings() as Record<string, unknown>;
    expect(result.secret_key).toBeUndefined();
    expect(JSON.stringify(result)).not.toContain(FAKE_SECRET);
  });
});
