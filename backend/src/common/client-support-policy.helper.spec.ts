/**
 * Feature 35 FR-016 / US-35.6: client support policy loader (signed,
 * content-addressed file, O-35-2) and the per-request decision (O-35-1,
 * O-35-4). Written by the feature-35 coder; not yet run (owner order
 * 2026-11-10).
 */
import { generateKeyPairSync, sign } from 'node:crypto';
import { sha256Digest } from './graph-surface-contracts-policy-helper';
import {
  decideClientVersion,
  isAllowlistedUpdateTarget,
  loadClientSupportPolicy,
  readClientIdentity,
  type ClientSupportPolicyLoad,
} from './client-support-policy.helper';

const NOW = new Date('2026-11-12T12:00:00Z');

function policyJson(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    policy_version: '2026.11.1',
    effective_from: '2026-11-01T00:00:00Z',
    expires_at: '2027-02-01T00:00:00Z',
    entries: [
      {
        kind: 'web',
        platform: 'web',
        channel: 'stable',
        min_supported_build: 100,
        latest_build: 101,
        deprecated_below_build: 101,
        deprecated_since: '2026-11-05T00:00:00Z',
        sunset_at: '2026-12-01T00:00:00Z',
        migration_guide_url: '/docs/upgrade',
        update_target: '/',
      },
      {
        kind: 'native',
        platform: 'android',
        channel: 'stable',
        min_supported_build: 40,
        latest_build: 45,
        update_target: 'https://play.google.com/store/apps/details?id=x',
      },
    ],
    ...overrides,
  });
}

function signedFiles(json = policyJson()): {
  env: Record<string, string>;
  files: Record<string, Buffer>;
} {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const bytes = Buffer.from(json, 'utf8');
  return {
    env: {
      CLIENT_SUPPORT_POLICY_PATH: '/p/policy.json',
      CLIENT_SUPPORT_POLICY_DIGEST: sha256Digest(bytes),
      CLIENT_SUPPORT_POLICY_SIGNATURE_PATH: '/p/policy.sig',
      CLIENT_SUPPORT_POLICY_PUBLIC_KEY_PATH: '/p/key.pem',
    },
    files: {
      '/p/policy.json': bytes,
      '/p/policy.sig': Buffer.from(
        sign(null, bytes, privateKey).toString('base64'),
      ),
      '/p/key.pem': Buffer.from(
        publicKey.export({ type: 'spki', format: 'pem' }),
      ),
    },
  };
}

const reader = (files: Record<string, Buffer>) => (p: string) => {
  const f = files[p];
  if (!f) throw new Error('ENOENT');
  return f;
};

describe('FR-016 / US-35.6 client support policy loader', () => {
  it('verifies a signed, content-addressed policy', () => {
    const { env, files } = signedFiles();
    const load = loadClientSupportPolicy(env, reader(files));
    expect(load.state).toBe('verified');
  });

  it('no configured path is absent (report-only)', () => {
    expect(loadClientSupportPolicy({}, reader({})).state).toBe('absent');
  });

  it('a changed byte fails the digest and stays unverified', () => {
    const { env, files } = signedFiles();
    files['/p/policy.json'] = Buffer.from(
      policyJson({ policy_version: '2026.11.2' }),
    );
    const load = loadClientSupportPolicy(env, reader(files));
    expect(load).toMatchObject({
      state: 'unverified',
      reason: 'digest_mismatch',
    });
  });

  it('a signature from another key is unverified', () => {
    const a = signedFiles();
    const b = signedFiles();
    const files = { ...a.files, '/p/key.pem': b.files['/p/key.pem'] };
    expect(loadClientSupportPolicy(a.env, reader(files))).toMatchObject({
      state: 'unverified',
      reason: 'signature_invalid',
    });
  });

  it('a missing signature is unverified, never verified by digest alone', () => {
    const { env, files } = signedFiles();
    const { CLIENT_SUPPORT_POLICY_SIGNATURE_PATH: _drop, ...rest } = env;
    expect(loadClientSupportPolicy(rest, reader(files))).toMatchObject({
      state: 'unverified',
      reason: 'signature_missing',
    });
  });

  it('a non-allowlisted update target makes the policy malformed', () => {
    const json = policyJson({
      entries: [
        {
          kind: 'web',
          platform: 'web',
          channel: 'stable',
          min_supported_build: 1,
          latest_build: 2,
          update_target: 'https://evil.example/',
        },
      ],
    });
    const { env, files } = signedFiles(json);
    expect(loadClientSupportPolicy(env, reader(files))).toMatchObject({
      state: 'unverified',
      reason: 'malformed',
    });
  });

  it('allowlists same-origin reload for web and the platform store for native', () => {
    expect(isAllowlistedUpdateTarget('web', 'web', '/')).toBe(true);
    expect(isAllowlistedUpdateTarget('web', 'web', '//evil.example')).toBe(
      false,
    );
    expect(
      isAllowlistedUpdateTarget(
        'native',
        'ios',
        'https://apps.apple.com/app/id1',
      ),
    ).toBe(true);
    expect(
      isAllowlistedUpdateTarget('native', 'ios', 'https://play.google.com/x'),
    ).toBe(false);
  });
});

describe('FR-016 / US-35.6 client identity and decision', () => {
  const { env, files } = signedFiles();
  const verified = loadClientSupportPolicy(env, reader(files));
  const id = (platform: string, build: string) =>
    readClientIdentity(
      {
        'x-client-platform': platform,
        'x-client-channel': 'stable',
        'x-client-build': build,
      },
      false,
    );

  it('O-35-1/O-35-4: an out-of-window web build is refused with safe details only', () => {
    const d = decideClientVersion(verified, id('web', '99'), NOW, true);
    expect(d).toEqual({
      action: 'refuse',
      safeDetails: { minimum_supported_build: 100, update_target: '/' },
    });
  });

  it('a deprecated web build carries Deprecation, Sunset and Link', () => {
    const d = decideClientVersion(verified, id('web', '100'), NOW, true);
    expect(d.action).toBe('deprecate');
    if (d.action !== 'deprecate') return;
    expect(Object.keys(d.headers).sort()).toEqual([
      'Deprecation',
      'Link',
      'Sunset',
    ]);
  });

  it('the current web build passes', () => {
    expect(decideClientVersion(verified, id('web', '101'), NOW, true)).toEqual({
      action: 'pass',
    });
  });

  it('native forced update stays disabled: logged, never refused', () => {
    const d = decideClientVersion(verified, id('android', '10'), NOW, true);
    expect(d).toMatchObject({
      action: 'pass',
      report: { reason: 'native_log_only', outcome: 'unsupported' },
    });
  });

  it('an unverified policy never refuses and reports the would-be verdict', () => {
    const load: ClientSupportPolicyLoad = {
      state: 'unverified',
      reason: 'digest_mismatch',
      candidate: verified.state === 'verified' ? verified.policy : null,
    };
    expect(decideClientVersion(load, id('web', '1'), NOW, true)).toMatchObject({
      action: 'pass',
      report: { verified: false, outcome: 'unsupported' },
    });
  });

  it('an expired policy never bricks clients (report-only)', () => {
    const later = new Date('2027-03-01T00:00:00Z');
    expect(
      decideClientVersion(verified, id('web', '1'), later, true),
    ).toMatchObject({
      action: 'pass',
      report: { reason: 'policy_not_live' },
    });
  });

  it('public pre-auth routes stay reachable for an outdated web build', () => {
    expect(
      decideClientVersion(verified, id('web', '1'), NOW, false),
    ).toMatchObject({
      action: 'pass',
      report: { reason: 'exempt_route' },
    });
  });

  it('an incomplete or malformed identity is never refused', () => {
    expect(id('web', 'abc')).toBeNull();
    expect(decideClientVersion(verified, null, NOW, true)).toEqual({
      action: 'pass',
    });
  });

  it('a verified BFF session is the web portal whatever the platform header claims', () => {
    const identity = readClientIdentity(
      {
        'x-client-platform': 'android',
        'x-client-channel': 'stable',
        'x-client-build': '1',
      },
      true,
    );
    expect(identity).toEqual({
      kind: 'web',
      platform: 'web',
      channel: 'stable',
      build: 1,
    });
  });
});
