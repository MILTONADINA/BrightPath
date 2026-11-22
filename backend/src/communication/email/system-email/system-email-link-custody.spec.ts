import { SystemEmailLinkCustody } from './system-email-link-custody.helper';

const LINK = '3f1c0a9e-1b2c-4d5e-8f90-112233445566';
const OTHER = '5b3c1d0f-2a4b-4c5d-9e6f-001122334455';
const URL_OK = `https://portal.example.test/auth/recovery#token=${'A'.repeat(43)}`;

describe('SystemEmailLinkCustody', () => {
  it('holds one link per issuance for exactly this process', () => {
    const custody = new SystemEmailLinkCustody();
    custody.hold(LINK, URL_OK);
    expect(custody.take(LINK)).toBe(URL_OK);
    custody.release(LINK);
    expect(custody.take(LINK)).toBeNull();
  });

  it('expires a held link when its bounded lifetime ends', () => {
    let now = 1000;
    const custody = new SystemEmailLinkCustody({ ttlMs: 50, now: () => now });
    custody.hold(LINK, URL_OK);
    now = 1049;
    expect(custody.take(LINK)).toBe(URL_OK);
    now = 1050;
    expect(custody.take(LINK)).toBeNull();
  });

  it('refuses a malformed or non-https link and an unknown issuance', () => {
    const custody = new SystemEmailLinkCustody();
    for (const [issuanceId, url] of [
      ['not-a-uuid', URL_OK],
      [LINK, 'http://portal.example.test/auth/recovery#token=x'],
      [LINK, 'https://user:secret@portal.example.test/auth/recovery'],
      [LINK, 'not a url'],
      [LINK, `https://portal.example.test/${'a'.repeat(2100)}`],
      [LINK, 42],
    ] as const) {
      expect(() => custody.hold(issuanceId, url as string)).toThrow(
        'SYSTEM_EMAIL_CUSTODY_DENIED',
      );
    }
    expect(custody.take('not-a-uuid')).toBeNull();
    expect(custody.take(OTHER)).toBeNull();
  });

  it('denies a new hold once the bounded holder is full', () => {
    const custody = new SystemEmailLinkCustody({ maxEntries: 1 });
    custody.hold(LINK, URL_OK);
    expect(() => custody.hold(OTHER, URL_OK)).toThrow(
      'SYSTEM_EMAIL_CUSTODY_FULL',
    );
    // Re-holding the same issuance replaces its link instead of growing.
    custody.hold(LINK, URL_OK);
    expect(custody.take(LINK)).toBe(URL_OK);
  });

  it('refuses a configuration outside the reviewed bounds', () => {
    expect(() => new SystemEmailLinkCustody({ maxEntries: 0 })).toThrow(
      'SYSTEM_EMAIL_CUSTODY_CONFIG',
    );
    expect(() => new SystemEmailLinkCustody({ ttlMs: 0 })).toThrow(
      'SYSTEM_EMAIL_CUSTODY_CONFIG',
    );
  });
});
