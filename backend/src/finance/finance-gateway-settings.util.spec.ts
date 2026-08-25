import {
  hasGatewaySecrets,
  isGatewayReady,
  mergeGatewaySecrets,
  safeGatewayView,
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
        { publishable_key: 'pk_1', secret_key: 'sk_secret' },
        { is_active: true, test_mode: null },
      );
      expect(view).toEqual({
        is_enabled: true,
        is_configured: true,
        publishable_key: 'pk_1',
      });
      expect(JSON.stringify(view)).not.toContain('sk_secret');
    });
    it('stripe: omits publishable_key when absent', () => {
      expect(
        safeGatewayView('stripe', {}, { is_active: false, test_mode: null }),
      ).toEqual({ is_enabled: false, is_configured: false });
    });
  });
});
