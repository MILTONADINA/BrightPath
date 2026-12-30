import {
  boundFreeText,
  freeTextRefusal,
  grantStateAt,
  identityRefusal,
  validateExternalLink,
} from './graph-alumni-profile-consent-policy-helper';

describe('alumni profile consent policy coverage gaps', () => {
  it('reports no grant before its window starts', () => {
    const grant = {
      window_start: new Date('2026-06-01T00:00:00Z'),
      window_end: new Date('2027-06-01T00:00:00Z'),
      revoked_at: null,
    } as never;
    expect(grantStateAt(grant, new Date('2026-01-01T00:00:00Z'))).toBe('NONE');
    expect(grantStateAt(grant, new Date('2026-07-01T00:00:00Z'))).toBe(
      'GRANTED',
    );
  });

  it('requires tenant scope before leaf school and identity version', () => {
    expect(identityRefusal({})).toBe('tenant_missing');
    expect(identityRefusal({ tenant_id: 't' })).toBe('leaf_missing');
    expect(
      identityRefusal({
        tenant_id: 't',
        organization_id: 'o',
        identity_version: 0,
      }),
    ).toBe('identity_version_missing');
    expect(
      identityRefusal({
        tenant_id: 't',
        organization_id: 'o',
        identity_version: 1,
      }),
    ).toBeNull();
  });

  it('refuses active schemes and control characters in free text', () => {
    expect(freeTextRefusal('open javascript:alert(1)')).toBe('active_scheme');
    expect(freeTextRefusal('hello\u0007world')).toBe('control_character');
    expect(freeTextRefusal('<b>x</b>')).toBe('markup');
    expect(freeTextRefusal('plain text')).toBeNull();
  });

  it('requires the bio to be exactly one entry', () => {
    expect(boundFreeText('BIO', ['a', 'b'])).toEqual({
      ok: false,
      reason: 'shape',
    });
    expect(boundFreeText('BIO', 'short bio')).toEqual({
      ok: true,
      entries: ['short bio'],
    });
  });

  it('refuses external links that are unparseable, carry credentials or a port, or are overlong', () => {
    expect(validateExternalLink('LINKEDIN', 'not a url')).toEqual({
      ok: false,
      reason: 'unparseable',
    });
    expect(
      validateExternalLink('LINKEDIN', 'https://user:pw@www.linkedin.com/in/a'),
    ).toEqual({
      ok: false,
      reason: 'credentials',
    });
    expect(
      validateExternalLink('LINKEDIN', 'https://www.linkedin.com:8443/in/a'),
    ).toEqual({ ok: false, reason: 'port' });
    expect(
      validateExternalLink(
        'LINKEDIN',
        `https://www.linkedin.com/in/${'a'.repeat(2100)}`,
      ),
    ).toEqual({
      ok: false,
      reason: 'too_long',
    });
    expect(
      validateExternalLink('LINKEDIN', 'https://www.linkedin.com/in/a'),
    ).toMatchObject({ ok: true });
  });
});
