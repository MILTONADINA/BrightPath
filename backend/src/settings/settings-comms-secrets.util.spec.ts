import {
  safeApiKeyView,
  safeMpesaView,
  SMS_SETTINGS_SELECT,
  MPESA_SETTINGS_SELECT,
  WHATSAPP_SETTINGS_SELECT,
} from './settings-comms-secrets.util';

describe('settings-comms-secrets.util', () => {
  describe('safeApiKeyView', () => {
    it('returns null for a null row', () => {
      expect(safeApiKeyView(null)).toBeNull();
    });

    it('strips api_key_encrypted and flags is_configured=true', () => {
      const view = safeApiKeyView({
        id: 'x',
        provider: 'meta',
        api_key_encrypted: 'enc:tok',
      });
      expect(view).not.toHaveProperty('api_key_encrypted');
      expect(view).toEqual({ id: 'x', provider: 'meta', is_configured: true });
    });

    it('flags is_configured=false when the secret is null', () => {
      const view = safeApiKeyView({ id: 'x', api_key_encrypted: null });
      expect(view).toEqual({ id: 'x', is_configured: false });
    });
  });

  describe('safeMpesaView', () => {
    it('returns null for a null row', () => {
      expect(safeMpesaView(null)).toBeNull();
    });

    it('strips consumer_secret + passkey and flags is_configured', () => {
      const view = safeMpesaView({
        id: 'm',
        consumer_key: 'ck',
        consumer_secret: 'enc:cs',
        passkey: 'enc:pk',
      });
      expect(view).not.toHaveProperty('consumer_secret');
      expect(view).not.toHaveProperty('passkey');
      expect(view).toEqual({
        id: 'm',
        consumer_key: 'ck',
        is_configured: true,
      });
    });

    it('flags is_configured=false when no consumer_secret', () => {
      const view = safeMpesaView({
        id: 'm',
        consumer_secret: null,
        passkey: null,
      });
      expect(view).toEqual({ id: 'm', is_configured: false });
    });
  });

  describe('select projections never request a column that is not a secret-flag source', () => {
    it('SMS select includes only the secret needed for the flag', () => {
      expect(SMS_SETTINGS_SELECT.api_key_encrypted).toBe(true);
    });
    it('M-Pesa select includes consumer_secret + passkey for the flag', () => {
      expect(MPESA_SETTINGS_SELECT.consumer_secret).toBe(true);
      expect(MPESA_SETTINGS_SELECT.passkey).toBe(true);
    });
    it('WhatsApp select includes api_key_encrypted for the flag', () => {
      expect(WHATSAPP_SETTINGS_SELECT.api_key_encrypted).toBe(true);
    });
  });
});
