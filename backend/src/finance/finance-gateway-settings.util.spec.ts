import {
  hasGatewaySecrets,
  isGatewayDispatchReady,
  isGatewayReady,
  mergeGatewaySecrets,
  safeGatewayView,
  stripeKeysMatchMode,
} from './finance-gateway-settings.util';

describe('finance-gateway-settings.util', () => {
  describe('hasGatewaySecrets', () => {
    it('is true when a real secret value is present', () => {
      expect(hasGatewaySecrets({ consumer_secret: 'x' })).toBe(true);
      expect(hasGatewaySecrets({ passkey: 'x' })).toBe(true);
      expect(hasGatewaySecrets({ secret_key: 'x' })).toBe(true);
    });
    it('is false for empty, non-string, or only-non-secret fields', () => {
      expect(hasGatewaySecrets({})).toBe(false);
      expect(hasGatewaySecrets({ consumer_secret: '' })).toBe(false);
      expect(hasGatewaySecrets({ secret_key: 123 })).toBe(false);
      expect(hasGatewaySecrets({ business_shortcode: '174379' })).toBe(false);
    });
  });

  describe('isGatewayReady', () => {
    it('requires the complete provider-specific credential bundle', () => {
      expect(isGatewayReady('mpesa', { consumer_secret: 'only-one' })).toBe(
        false,
      );
      expect(
        isGatewayReady('mpesa', {
          consumer_key: 'key',
          consumer_secret: 'secret',
          business_shortcode: '174379',
          passkey: 'passkey',
        }),
      ).toBe(true);
      expect(isGatewayReady('stripe', { secret_key: 'secret' })).toBe(false);
      expect(
        isGatewayReady('stripe', {
          publishable_key: 'public',
          secret_key: 'secret',
          webhook_secret: 'webhook',
        }),
      ).toBe(true);
    });
  });

  describe('mergeGatewaySecrets', () => {
    it('overlays provided non-empty fields onto the existing blob', () => {
      expect(
        mergeGatewaySecrets({ a: '1', b: '2' }, { b: '3', c: '4' }),
      ).toEqual({ a: '1', b: '3', c: '4' });
    });
    it('preserves existing values for omitted/blank/null/undefined fields', () => {
      expect(
        mergeGatewaySecrets(
          { secret_key: 'keep' },
          { secret_key: '', other: undefined, more: null },
        ),
      ).toEqual({ secret_key: 'keep' });
    });
  });

  describe('stripeKeysMatchMode', () => {
    const testConfig = {
      publishable_key: 'pk_test_public',
      secret_key: 'sk_test_secret',
      webhook_secret: 'whsec_signing',
    };
    const liveConfig = {
      publishable_key: 'pk_live_public',
      secret_key: 'sk_live_secret',
      webhook_secret: 'whsec_signing',
    };

    it('accepts only complete, role-correct Stripe credentials in the selected mode', () => {
      expect(stripeKeysMatchMode(testConfig, true)).toBe(true);
      expect(stripeKeysMatchMode(liveConfig, false)).toBe(true);
      expect(isGatewayDispatchReady('stripe', testConfig)).toBe(true);
      expect(
        isGatewayDispatchReady('stripe', {
          ...liveConfig,
          is_test_mode: false,
        }),
      ).toBe(true);
    });

    it('rejects keys whose provider modes disagree with the toggle or one another', () => {
      expect(stripeKeysMatchMode(testConfig, false)).toBe(false);
      expect(
        stripeKeysMatchMode(
          { ...testConfig, secret_key: 'sk_live_secret' },
          true,
        ),
      ).toBe(false);
    });

    it.each([
      [
        'swapped key roles',
        { ...testConfig, publishable_key: 'sk_test_secret' },
      ],
      ['swapped secret role', { ...testConfig, secret_key: 'pk_test_public' }],
      [
        'unknown publishable prefix',
        { ...testConfig, publishable_key: 'rk_test_key' },
      ],
      [
        'unknown secret prefix',
        { ...testConfig, secret_key: 'secret_test_key' },
      ],
      [
        'missing publishable key',
        { ...testConfig, publishable_key: undefined },
      ],
      ['missing secret key', { ...testConfig, secret_key: undefined }],
      [
        'invalid webhook prefix',
        { ...testConfig, webhook_secret: 'hook_signing' },
      ],
      ['empty webhook suffix', { ...testConfig, webhook_secret: 'whsec_' }],
      [
        'trailing key whitespace',
        { ...testConfig, secret_key: 'sk_test_secret\n' },
      ],
      [
        'trailing webhook whitespace',
        { ...testConfig, webhook_secret: 'whsec_signing\n' },
      ],
    ])('fails dispatch closed for %s', (_label, config) => {
      expect(stripeKeysMatchMode(config, true)).toBe(false);
      expect(isGatewayDispatchReady('stripe', config)).toBe(false);
    });
  });

  describe('safeGatewayView', () => {
    it('mpesa: exposes enablement + sandbox + shortcode, never secrets', () => {
      const view = safeGatewayView(
        'mpesa',
        {
          consumer_key: 'ck',
          consumer_secret: 'cs',
          business_shortcode: '174379',
          passkey: 'pk',
        },
        { is_active: true, test_mode: false },
      );
      expect(view).toEqual({
        is_enabled: true,
        is_configured: true,
        is_sandbox: false,
        business_shortcode: '174379',
      });
    });
    it('mpesa: defaults is_enabled/is_sandbox and omits a missing shortcode', () => {
      expect(
        safeGatewayView('mpesa', {}, { is_active: null, test_mode: null }),
      ).toEqual({ is_enabled: false, is_configured: false, is_sandbox: true });
    });
    it('stripe: exposes publishable_key only, never the secret_key', () => {
      const view = safeGatewayView(
        'stripe',
        {
          publishable_key: 'pk_test_public',
          secret_key: 'sk_test_secret',
          webhook_secret: 'whsec_secret',
        },
        { is_active: true, test_mode: null },
      );
      expect(view).toEqual({
        is_enabled: true,
        is_configured: true,
        is_test_mode: true,
        publishable_key: 'pk_test_public',
      });
      expect(JSON.stringify(view)).not.toContain('sk_test_secret');
      expect(JSON.stringify(view)).not.toContain('whsec_secret');
    });
    it('stripe: fails closed and never exposes a secret swapped into the public field', () => {
      const swappedSecret = 'sk_test_do-not-leak';
      const view = safeGatewayView(
        'stripe',
        {
          publishable_key: swappedSecret,
          secret_key: 'pk_test_public',
          webhook_secret: 'whsec_secret',
        },
        { is_active: true, test_mode: true },
      );

      expect(view).toEqual({
        is_enabled: false,
        is_configured: false,
        is_test_mode: true,
      });
      expect(JSON.stringify(view)).not.toContain(swappedSecret);
    });
    it('stripe: omits publishable_key when absent', () => {
      expect(
        safeGatewayView('stripe', {}, { is_active: false, test_mode: null }),
      ).toEqual({
        is_enabled: false,
        is_configured: false,
        is_test_mode: true,
      });
    });
  });
});

import { InternalServerErrorException } from '@nestjs/common';
import {
  decryptGatewaySettings,
  gatewayErrorMessage,
} from './finance-gateway-settings.util';

describe('finance-gateway-settings.util decrypt and messages', () => {
  it('returns an empty config when nothing is stored', () => {
    const decrypt = jest.fn();
    expect(decryptGatewaySettings(undefined, decrypt)).toEqual({});
    expect(decryptGatewaySettings({}, decrypt)).toEqual({});
    expect(decrypt).not.toHaveBeenCalled();
  });
  it('parses the decrypted blob', () => {
    expect(
      decryptGatewaySettings({ _enc: 'c' }, () => '{"passkey":"p"}'),
    ).toEqual({ passkey: 'p' });
  });
  it('fails loud when decryption or parsing fails', () => {
    expect(() =>
      decryptGatewaySettings({ _enc: 'c' }, () => {
        throw new Error('bad key');
      }),
    ).toThrow(InternalServerErrorException);
    expect(() =>
      decryptGatewaySettings({ _enc: 'c' }, () => 'not json'),
    ).toThrow(InternalServerErrorException);
  });
  it('reports dispatch readiness for mpesa callback urls', () => {
    const base = {
      consumer_key: 'k',
      consumer_secret: 's',
      business_shortcode: '1',
      passkey: 'p',
    };
    expect(isGatewayDispatchReady('mpesa', base)).toBe(false);
    expect(
      isGatewayDispatchReady('mpesa', { ...base, callback_url: 'not a url' }),
    ).toBe(false);
    expect(
      isGatewayDispatchReady('mpesa', {
        ...base,
        callback_url: 'http://x.example/cb',
      }),
    ).toBe(false);
    expect(
      isGatewayDispatchReady('mpesa', {
        ...base,
        callback_url: 'https://x.example/cb',
      }),
    ).toBe(true);
  });
  it('falls back to secret presence for unknown gateways and checks stripe mode', () => {
    expect(isGatewayReady('other', { secret_key: 'x' })).toBe(true);
    expect(isGatewayReady('other', {})).toBe(false);
    const stripe = {
      publishable_key: 'pk_test_1',
      secret_key: 'sk_test_1',
      webhook_secret: 'whsec_1',
    };
    expect(isGatewayDispatchReady('stripe', stripe)).toBe(true);
    expect(
      isGatewayDispatchReady('stripe', { ...stripe, is_test_mode: false }),
    ).toBe(false);
    expect(
      isGatewayDispatchReady('mtn', {
        api_key: 'a',
        collection_url: 'https://x',
        currency: 'UGX',
      }),
    ).toBe(true);
  });
  it('uses a generic gateway error message', () => {
    expect(gatewayErrorMessage(new Error('secret detail'))).toBe(
      'Connection failed',
    );
  });
});
