import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { normalizeApiBaseUrl, normalizePortalUrl } from './constants';
import {
  buildContentSecurityPolicy,
  createContentSecurityPolicyNonce,
} from './security';

const NONCE = '0123456789abcdef0123456789abcdef';

describe('marketing API URL contract', () => {
  it('adds the canonical API prefix to a configured backend origin', () => {
    assert.equal(
      normalizeApiBaseUrl('https://api.example.test'),
      'https://api.example.test/api/v1',
    );
  });

  it('does not duplicate an existing API prefix or trailing slash', () => {
    assert.equal(
      normalizeApiBaseUrl('https://api.example.test/api/v1/'),
      'https://api.example.test/api/v1',
    );
  });

  it('rejects unexpected paths instead of silently targeting the wrong API', () => {
    assert.throws(
      () => normalizeApiBaseUrl('https://api.example.test/rest/v1'),
      /path must be empty or exactly \/api\/v1/,
    );
  });
});

describe('marketing portal URL contract', () => {
  it('normalizes a configured portal URL without changing its path', () => {
    assert.equal(
      normalizePortalUrl('https://portal.example.test/sign-in/'),
      'https://portal.example.test/sign-in',
    );
  });

  it('rejects URLs that could leak credentials or change navigation', () => {
    assert.throws(
      () => normalizePortalUrl('https://user:secret@portal.example.test'),
      /must not contain credentials/,
    );
    assert.throws(
      () => normalizePortalUrl('https://portal.example.test?next=elsewhere'),
      /must not contain credentials, query parameters, or a fragment/,
    );
  });
});

describe('marketing content security policy contract', () => {
  it('denies every framing ancestor explicitly', () => {
    const policy = buildContentSecurityPolicy({
      apiOrigin: 'https://api.example.test',
      portalOrigin: 'https://portal.example.test',
      isDevelopment: false,
      nonce: NONCE,
    });

    assert.match(policy, /(?:^|;)\s*frame-ancestors\s+'none'(?:;|$)/);
  });

  it('uses the configured API and portal origins for their distinct purposes', () => {
    const policy = buildContentSecurityPolicy({
      apiOrigin: 'https://api.example.test',
      portalOrigin: 'https://portal.example.test',
      isDevelopment: false,
      nonce: NONCE,
    });

    assert.match(
      policy,
      /connect-src 'self' https:\/\/api\.example\.test(?:;|$)/,
    );
    assert.match(
      policy,
      /form-action[^;]*https:\/\/portal\.example\.test(?:\s|;|$)/,
    );
    assert.match(
      policy,
      /form-action[^;]*https:\/\/api\.example\.test(?:;|$)/,
    );
    assert.match(policy, new RegExp(`'nonce-${NONCE}'`));
    assert.match(policy, /'strict-dynamic'/);
    assert.doesNotMatch(policy, /script-src[^;]*'unsafe-inline'/);
    assert.doesNotMatch(policy, /unsafe-eval/);
  });

  it('allows the development runtime without weakening production policy', () => {
    const policy = buildContentSecurityPolicy({
      apiOrigin: 'http://127.0.0.1:3001',
      portalOrigin: 'http://127.0.0.1:3002',
      isDevelopment: true,
      nonce: NONCE,
    });

    assert.match(policy, /script-src[^;]*'unsafe-eval'/);
  });

  it('derives a validated nonce from an unpredictable UUID source', () => {
    assert.equal(
      createContentSecurityPolicyNonce(
        () => '01234567-89ab-cdef-0123-456789abcdef',
      ),
      NONCE,
    );
    assert.throws(
      () => createContentSecurityPolicyNonce(() => "bad'value"),
      /128-bit UUID/,
    );
  });

  it('rejects an absent or injection-shaped nonce', () => {
    for (const nonce of ['', "abc' 'unsafe-inline'", 'A'.repeat(32)]) {
      assert.throws(
        () =>
          buildContentSecurityPolicy({
            apiOrigin: 'https://api.example.test',
            portalOrigin: 'https://portal.example.test',
            isDevelopment: false,
            nonce,
          }),
        /CSP nonce/,
      );
    }
  });
});
