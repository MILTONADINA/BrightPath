import { ServiceUnavailableException } from '@nestjs/common';
import {
  decodeConfig,
  mergeDefined,
  emailPatch,
  ssoPatch,
  validateSmtpConfig,
} from './settings-integrations-ext.helper';

describe('settings-integrations-ext.helper', () => {
  describe('decodeConfig', () => {
    it('returns {} for a null ciphertext without calling decrypt', () => {
      const decrypt = jest.fn();
      expect(decodeConfig(decrypt, null)).toEqual({});
      expect(decrypt).not.toHaveBeenCalled();
    });

    it('parses a decrypted JSON blob', () => {
      expect(decodeConfig((s) => s, '{"a":1}')).toEqual({ a: 1 });
    });

    // R78: an UNDECRYPTABLE stored blob must NOT be masked as {}. It used to be,
    // so the settings UI rendered blank secret fields and the next save wrote
    // those blanks over the live SMTP password / SSO client secret — destroying
    // credentials whose ciphertext is unrecoverable. A decrypt failure is an
    // infrastructure fault (rotated/missing ENCRYPTION_KEY), not "no config".
    it('R78: THROWS on undecryptable input (never masks it as an empty config)', () => {
      const decrypt = () => {
        throw new Error('bad');
      };
      expect(() => decodeConfig(decrypt, 'garbage')).toThrow(
        ServiceUnavailableException,
      );
      expect(() => decodeConfig(decrypt, 'garbage')).toThrow(
        /could not be decrypted/i,
      );
    });
  });

  describe('mergeDefined', () => {
    it('overwrites defined keys and preserves the rest', () => {
      expect(mergeDefined({ a: 1, b: 2 }, { b: 3, c: undefined })).toEqual({
        a: 1,
        b: 3,
      });
    });
  });

  describe('emailPatch / ssoPatch', () => {
    it('emailPatch maps the SMTP fields', () => {
      expect(emailPatch({ provider: 'smtp', smtp_host: 'h' })).toMatchObject({
        smtp_host: 'h',
      });
    });

    it('ssoPatch maps the SSO fields', () => {
      expect(
        ssoPatch({ provider_type: 'oauth', client_id: 'cid' }),
      ).toMatchObject({ client_id: 'cid' });
    });
  });

  describe('validateSmtpConfig', () => {
    it('passes a complete config', () => {
      expect(
        validateSmtpConfig({
          smtp_host: 'h',
          smtp_port: 587,
          smtp_username: 'u',
          smtp_password: 'p',
          from_email: 'a@b.co',
        }).success,
      ).toBe(true);
    });

    it('fails an empty config', () => {
      expect(validateSmtpConfig({}).success).toBe(false);
    });
  });
});
