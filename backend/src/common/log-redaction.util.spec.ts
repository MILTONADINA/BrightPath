import {
  scrubLogText,
  scrubLogTextOrNull,
  scrubLogValue,
} from './log-redaction.util';

const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1In0.c2lnbmF0dXJl';

describe('scrubLogText (INV-SEC-056)', () => {
  it('redacts an email address', () => {
    expect(scrubLogText('Failed for jane.doe+school@example.co.ke today')).toBe(
      'Failed for [redacted-email] today',
    );
  });

  it('redacts a bearer token and keeps the scheme word', () => {
    expect(scrubLogText('Authorization: Bearer abc123.def-456_ghi=')).toBe(
      'Authorization: Bearer [redacted]',
    );
  });

  it('redacts a JWT-shaped string', () => {
    expect(scrubLogText(`token=${JWT} rejected`)).toBe(
      'token=[redacted-jwt] rejected',
    );
  });

  it('redacts a JWT that follows a Bearer scheme without leaving the token behind', () => {
    const scrubbed = scrubLogText(`Bearer ${JWT}`);
    expect(scrubbed).toBe('Bearer [redacted]');
    expect(scrubbed).not.toContain('eyJ');
  });

  it('redacts opaque token-like values in a URL query and fragment, keeping the key', () => {
    expect(
      scrubLogText(
        'https://app.example.test/auth/callback?token=tok-Q7v2&code=cod-X9p4#access_token=acc-R3m8&refresh_token=ref-K5t1&type=recovery',
      ),
    ).toBe(
      'https://app.example.test/auth/callback?token=[redacted]&code=[redacted]#access_token=[redacted]&refresh_token=[redacted]&type=recovery',
    );
  });

  it('leaves ordinary error text untouched', () => {
    expect(scrubLogText('TypeError: cannot read properties of undefined')).toBe(
      'TypeError: cannot read properties of undefined',
    );
  });

  it('does not treat a plain eyJ-prefixed word as a JWT', () => {
    expect(scrubLogText('eyJust a word.')).toBe('eyJust a word.');
  });

  it('masks a phone number in free text, keeping only its last four digits (INV-SEC-005)', () => {
    expect(scrubLogText('Invalid recipient 254712345678 for school')).toBe(
      'Invalid recipient ********5678 for school',
    );
  });

  it('leaves short numeric error text untouched by the phone scrub', () => {
    expect(scrubLogText('HTTP 429 after 3 attempts')).toBe(
      'HTTP 429 after 3 attempts',
    );
  });
});

describe('scrubLogTextOrNull', () => {
  it('keeps null and undefined as null', () => {
    expect(scrubLogTextOrNull(null)).toBeNull();
    expect(scrubLogTextOrNull(undefined)).toBeNull();
  });

  it('scrubs a present string', () => {
    expect(scrubLogTextOrNull('ops@example.com')).toBe('[redacted-email]');
  });
});

describe('scrubLogValue', () => {
  it('scrubs nested string values, arrays and object keys', () => {
    const scrubbed = scrubLogValue({
      'owner@example.com': 'x',
      page: '/reset?email=parent@example.org',
      trace: ['Bearer s3cr3t-token', { auth: `Bearer ${JWT}` }],
      severity: 'error',
      count: 3,
      flag: true,
      missing: null,
    });

    expect(scrubbed).toEqual({
      '[redacted-email]': 'x',
      page: '/reset?email=[redacted-email]',
      trace: ['Bearer [redacted]', { auth: 'Bearer [redacted]' }],
      severity: 'error',
      count: 3,
      flag: true,
      missing: null,
    });
    expect(JSON.stringify(scrubbed)).not.toMatch(
      /owner@|parent@|s3cr3t|eyJhbGci/,
    );
  });

  it('does not mutate the value it was given', () => {
    const input = { message: 'mail a@b.co' };
    scrubLogValue(input);
    expect(input.message).toBe('mail a@b.co');
  });
});
