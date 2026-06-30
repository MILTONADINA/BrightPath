import { PlatformPublicSettingsService } from './platform-public-settings.service';

describe('PlatformPublicSettingsService', () => {
  const service = new PlatformPublicSettingsService();
  const ORIGINAL = {
    pk: process.env.STRIPE_PUBLISHABLE_KEY,
    sk: process.env.STRIPE_SECRET_KEY,
  };
  const FAKE_SECRET = ['stub', 'secret', 'value'].join('-');

  afterEach(() => {
    process.env.STRIPE_PUBLISHABLE_KEY = ORIGINAL.pk;
    process.env.STRIPE_SECRET_KEY = ORIGINAL.sk;
  });

  it('exposes the configured publishable key and marks enabled when a secret key is set', () => {
    process.env.STRIPE_PUBLISHABLE_KEY = 'pk_live_xyz';
    process.env.STRIPE_SECRET_KEY = FAKE_SECRET;
    expect(service.getStripeSettings()).toEqual({
      enabled: true,
      publishable_key: 'pk_live_xyz',
    });
  });

  it('falls back to the mock key and reports disabled when the secret key is absent', () => {
    delete process.env.STRIPE_PUBLISHABLE_KEY;
    delete process.env.STRIPE_SECRET_KEY;
    expect(service.getStripeSettings()).toEqual({
      enabled: false,
      publishable_key: 'pk_test_mock',
    });
  });

  it('never returns the secret key', () => {
    process.env.STRIPE_SECRET_KEY = FAKE_SECRET;
    const result = service.getStripeSettings() as Record<string, unknown>;
    expect(result.secret_key).toBeUndefined();
    expect(JSON.stringify(result)).not.toContain(FAKE_SECRET);
  });
});
