import { createHash } from 'crypto';
import {
  OAUTH_START_TTL_MS,
  browserSdkExceptionAdmits,
  buildStartRecord,
  ceremonyHash,
  containsProviderSecret,
  generateCeremonySecrets,
  verifyCallback,
  ACCEPTED_BROWSER_SDK_EXCEPTIONS,
  BrowserSdkExceptionContract,
} from './provider-custody-oauth-policy.helper';

const NOW = new Date('2026-11-10T12:00:00Z');
const binding = {
  tenant_id: 't1',
  organization_id: null,
  principal_id: 'u1',
  provider: 'google_classroom',
  purpose: 'lms.roster.read',
  redirect_uri: 'https://api.example.test/api/v1/integrations/oauth/callback',
  browser_binding: 'browser-cookie-1',
};
const callback = {
  tenant_id: 't1',
  principal_id: 'u1',
  redirect_uri: binding.redirect_uri,
  browser_binding: 'browser-cookie-1',
};

describe('FR-001 single-use, time-bounded start record with state, nonce and PKCE', () => {
  const secrets = generateCeremonySecrets();
  const record = buildStartRecord(binding, secrets, NOW);

  it('generates distinct high-entropy state and nonce and an S256 challenge', () => {
    const again = generateCeremonySecrets();
    expect(secrets.state).not.toEqual(again.state);
    expect(secrets.state.length).toBeGreaterThanOrEqual(43);
    expect(secrets.pkce_challenge).toEqual(
      createHash('sha256').update(secrets.pkce_verifier).digest('base64url'),
    );
    expect(secrets.pkce_method).toBe('S256');
  });

  it('persists only hashes and binds principal, tenant, provider, purpose, redirect, browser', () => {
    expect(record.state_hash).toBe(ceremonyHash(secrets.state));
    expect(JSON.stringify(record)).not.toContain(secrets.state);
    expect(JSON.stringify(record)).not.toContain(secrets.pkce_verifier);
    expect(record).toMatchObject({
      tenant_id: 't1',
      principal_id: 'u1',
      provider: 'google_classroom',
      purpose: 'lms.roster.read',
      consumed_at: null,
    });
    expect(record.expires_at.getTime() - NOW.getTime()).toBe(
      OAUTH_START_TTL_MS,
    );
  });
});

describe('FR-002 / US-73.1 callback refused before any provider call (BP-BLUEPRINT-0444-AC-001)', () => {
  const record = buildStartRecord(binding, generateCeremonySecrets(), NOW);

  it('admits the exact principal, tenant, browser and redirect', () => {
    expect(verifyCallback(record, callback, NOW)).toBeNull();
  });
  it.each([
    ['missing', null, callback, NOW],
    ['consumed', { ...record, consumed_at: NOW }, callback, NOW],
    ['expired', record, callback, new Date(NOW.getTime() + OAUTH_START_TTL_MS)],
    ['tenant', record, { ...callback, tenant_id: 't2' }, NOW],
    ['principal', record, { ...callback, principal_id: 'u2' }, NOW],
    ['browser', record, { ...callback, browser_binding: 'other-browser' }, NOW],
    [
      'redirect',
      record,
      { ...callback, redirect_uri: 'https://evil.test/cb' },
      NOW,
    ],
  ])('refuses %s', (reason, rec, cb, now) => {
    expect(verifyCallback(rec as never, cb, now)).toBe(reason);
  });
});

describe('FR-003 tokens never appear in a response, URL or log body', () => {
  it.each([
    [{ access_token: 'x' }],
    [{ integration: { refresh_token: 'x' } }],
    [{ data: [{ code: 'auth-code' }] }],
    [{ config_encrypted: 'blob' }],
  ])('detects a secret-bearing key in %j', (payload) => {
    expect(containsProviderSecret(payload)).toBe(true);
  });
  it('a secret-free projection passes', () => {
    expect(
      containsProviderSecret({
        id: '1',
        provider: 'zoom',
        is_configured: true,
        status: 'CANDIDATE',
        lifecycle_state: 'QUARANTINED',
      }),
    ).toBe(false);
  });
});

describe('FR-004 browser-SDK exceptions never widen token custody', () => {
  const full: BrowserSdkExceptionContract = {
    provider: 'zoom',
    accepted_adr_ref: 'ADR-0XX',
    minimum_authority: ['meeting.join'],
    allowed_origin: 'https://portal.example.test',
    max_lifetime_seconds: 300,
    effect: 'join one meeting',
    recovery: 'revoke the meeting capability',
    exposes_delegated_token: false,
  };
  it('no exception is accepted today (O-73-2)', () => {
    expect(ACCEPTED_BROWSER_SDK_EXCEPTIONS).toHaveLength(0);
    expect(browserSdkExceptionAdmits('zoom')).toBe(false);
  });
  it('a complete accepted contract admits only its provider', () => {
    expect(browserSdkExceptionAdmits('zoom', [full])).toBe(true);
    expect(browserSdkExceptionAdmits('teams', [full])).toBe(false);
  });
  it.each([
    ['no ADR', { accepted_adr_ref: null }],
    ['token exposure', { exposes_delegated_token: true }],
    ['no minimum authority', { minimum_authority: [] }],
    ['insecure origin', { allowed_origin: 'http://x' }],
    ['unbounded lifetime', { max_lifetime_seconds: 0 }],
    ['no recovery', { recovery: '' }],
  ])('refuses a contract with %s', (_l, over) => {
    expect(browserSdkExceptionAdmits('zoom', [{ ...full, ...over }])).toBe(
      false,
    );
  });
});
