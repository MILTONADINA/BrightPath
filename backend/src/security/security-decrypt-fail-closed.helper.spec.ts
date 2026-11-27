import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  decryptStoredMfaSecret,
  legacyPlaintextWindowEnd,
} from './security-decrypt-fail-closed.helper';

const NOW = new Date('2026-11-10T12:00:00Z');
const failing = {
  decrypt: () => {
    throw new Error('bad tag');
  },
};

describe('fail-closed stored-secret decryption (feature 80)', () => {
  it('FR-004 SecurityService getMFASecret fails closed instead of returning stored bytes when decryption fails after key rotation', () => {
    try {
      decryptStoredMfaSecret(failing, 'stored-bytes', NOW, null);
      throw new Error('returned stored bytes');
    } catch (e) {
      expect(e).toBeInstanceOf(DomainException);
      expect((e as DomainException).code).toBe(
        ErrorCode.SECURITY_DECRYPTION_FAILED,
      );
      expect(
        JSON.stringify((e as DomainException).getResponse()),
      ).not.toContain('stored-bytes');
    }
  });

  it('FR-004 legacy plaintext is returned only inside the bounded window', () => {
    const open = new Date('2026-11-11T00:00:00Z');
    expect(decryptStoredMfaSecret(failing, 'legacy', NOW, open)).toBe('legacy');
    expect(() =>
      decryptStoredMfaSecret(
        failing,
        'legacy',
        new Date('2026-11-12T00:00:00Z'),
        open,
      ),
    ).toThrow(DomainException);
  });

  it('FR-004 a successful decrypt is returned unchanged', () => {
    expect(
      decryptStoredMfaSecret({ decrypt: () => 'plain' }, 'ct', NOW, null),
    ).toBe('plain');
  });

  it('FR-004 an unset or invalid window end means no window', () => {
    expect(legacyPlaintextWindowEnd(undefined)).toBeNull();
    expect(legacyPlaintextWindowEnd('not a date')).toBeNull();
    expect(
      legacyPlaintextWindowEnd('2026-12-01T00:00:00Z')?.toISOString(),
    ).toBe('2026-12-01T00:00:00.000Z');
  });
});
