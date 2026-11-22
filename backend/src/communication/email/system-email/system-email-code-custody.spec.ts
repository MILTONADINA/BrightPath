import { SystemEmailCodeCustody } from './system-email-code-custody.helper';

const CHALLENGE = '3f1c0a9e-1b2c-4d5e-8f90-112233445566';
const OTHER = '5b3c1d0f-2a4b-4c5d-9e6f-001122334455';
const CODE = '123456';

describe('SystemEmailCodeCustody', () => {
  it('holds one code per challenge for exactly this process', () => {
    const custody = new SystemEmailCodeCustody();
    custody.hold(CHALLENGE, CODE);
    expect(custody.take(CHALLENGE)).toBe(CODE);
    custody.release(CHALLENGE);
    expect(custody.take(CHALLENGE)).toBeNull();
  });

  it('expires a held code when its bounded lifetime ends', () => {
    let now = 1000;
    const custody = new SystemEmailCodeCustody({ ttlMs: 50, now: () => now });
    custody.hold(CHALLENGE, CODE);
    now = 1049;
    expect(custody.take(CHALLENGE)).toBe(CODE);
    now = 1050;
    expect(custody.take(CHALLENGE)).toBeNull();
  });

  it('refuses a malformed challenge or code and keeps an unknown challenge empty', () => {
    const custody = new SystemEmailCodeCustody();
    for (const [challengeId, code] of [
      ['not-a-uuid', CODE],
      [CHALLENGE, '12345'],
      [CHALLENGE, '1234567'],
      [CHALLENGE, 'abcdef'],
      [CHALLENGE, '123456\n'],
      [CHALLENGE, 42],
    ] as const) {
      expect(() => custody.hold(challengeId, code as string)).toThrow(
        'SYSTEM_EMAIL_CUSTODY_DENIED',
      );
    }
    expect(custody.take('not-a-uuid')).toBeNull();
    expect(custody.take(OTHER)).toBeNull();
  });

  it('denies a new hold once the bounded holder is full', () => {
    const custody = new SystemEmailCodeCustody({ maxEntries: 1 });
    custody.hold(CHALLENGE, CODE);
    expect(() => custody.hold(OTHER, CODE)).toThrow(
      'SYSTEM_EMAIL_CUSTODY_FULL',
    );
    // Re-holding the same challenge replaces its code instead of growing.
    custody.hold(CHALLENGE, '654321');
    expect(custody.take(CHALLENGE)).toBe('654321');
  });

  it('refuses a configuration outside the reviewed bounds', () => {
    expect(() => new SystemEmailCodeCustody({ maxEntries: 0 })).toThrow(
      'SYSTEM_EMAIL_CUSTODY_CONFIG',
    );
    expect(() => new SystemEmailCodeCustody({ ttlMs: 0 })).toThrow(
      'SYSTEM_EMAIL_CUSTODY_CONFIG',
    );
  });
});
