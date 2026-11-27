import { generateKeyPairSync, sign } from 'node:crypto';
import {
  decideClientVersion,
  isAllowlistedUpdateTarget,
  loadClientSupportPolicy,
  parseClientSupportPolicy,
  readClientIdentity,
  type ClientSupportPolicyLoad,
} from './client-support-policy.helper';
import { sha256Digest } from './graph-surface-contracts-policy-helper';
import type { ClientSupportPolicy } from './release-coexistence.helper';

const NOW = new Date('2026-06-01T00:00:00Z');

function policyJson(
  mutate: (p: Record<string, any>) => void = () => undefined,
): string {
  const p: Record<string, any> = {
    policy_version: 'v1.0',
    effective_from: '2026-01-01T00:00:00Z',
    expires_at: '2027-01-01T00:00:00Z',
    entries: [
      {
        kind: 'web',
        platform: 'web',
        channel: 'stable',
        min_supported_build: 10,
        latest_build: 20,
        update_target: '/reload',
      },
      {
        kind: 'native',
        platform: 'android',
        channel: 'stable',
        min_supported_build: 5,
        latest_build: 9,
        update_target: 'https://play.google.com/store/apps/details?id=x',
      },
    ],
  };
  mutate(p);
  return JSON.stringify(p);
}
const parse = (mutate?: (p: Record<string, any>) => void) => {
  const bytes = Buffer.from(policyJson(mutate));
  return parseClientSupportPolicy(bytes, sha256Digest(bytes));
};
const entryMutation =
  (fn: (e: Record<string, any>) => void) => (p: Record<string, any>) =>
    fn(p.entries[0]);

describe('parseClientSupportPolicy', () => {
  it('parses a valid policy, binding its digest and keeping optional deprecation fields', () => {
    const bytes = Buffer.from(
      policyJson((p) => {
        Object.assign(p.entries[0], {
          deprecated_below_build: 15,
          deprecated_since: '2026-02-01T00:00:00Z',
          sunset_at: '2026-09-01T00:00:00Z',
          migration_guide_url: '/help/upgrade',
        });
      }),
    );
    const digest = sha256Digest(bytes);
    const policy = parseClientSupportPolicy(bytes, digest);
    expect(policy?.policyVersion).toBe('v1.0');
    expect(policy?.policyDigest).toBe(digest);
    expect(policy?.entries[0]).toMatchObject({
      kind: 'web',
      minSupportedBuild: 10,
      latestBuild: 20,
      updateTarget: '/reload',
      deprecatedBelowBuild: 15,
      migrationGuideUrl: '/help/upgrade',
    });
    expect(policy?.entries[0].deprecatedSince).toEqual(
      new Date('2026-02-01T00:00:00Z'),
    );
    expect(policy?.entries[0].sunsetAt).toEqual(
      new Date('2026-09-01T00:00:00Z'),
    );
    expect(policy?.entries).toHaveLength(2);
  });
  it.each(['{nope', 'null', '[]', '"x"'])(
    'refuses non-policy bytes %s',
    (text) => {
      expect(parseClientSupportPolicy(Buffer.from(text), 'd')).toBeNull();
    },
  );
  it.each<[string, (p: Record<string, any>) => void]>([
    ['no version', (p) => delete p.policy_version],
    ['version with spaces', (p) => (p.policy_version = 'v 1')],
    ['oversize version', (p) => (p.policy_version = 'v'.repeat(65))],
    ['bad effective_from', (p) => (p.effective_from = 'soon')],
    ['missing expires_at', (p) => delete p.expires_at],
    [
      'oversize date text',
      (p) => (p.expires_at = '2027-01-01T00:00:00Z' + ' '.repeat(40)),
    ],
    ['expiry equal to start', (p) => (p.expires_at = p.effective_from)],
    ['expiry before start', (p) => (p.expires_at = '2025-01-01T00:00:00Z')],
    ['no entries', (p) => (p.entries = [])],
    ['entries not an array', (p) => (p.entries = {})],
    [
      'too many entries',
      (p) =>
        (p.entries = Array.from({ length: 65 }, (_, i) => ({
          ...p.entries[0],
          channel: `c${i}`,
        }))),
    ],
    ['duplicate entry key', (p) => p.entries.push({ ...p.entries[0] })],
    ['non-object entry', (p) => p.entries.push('x')],
  ])('refuses %s', (_n, mutate) => {
    expect(parse(mutate)).toBeNull();
  });
  it.each<[string, (e: Record<string, any>) => void]>([
    ['unknown kind', (e) => (e.kind = 'desktop')],
    ['platform not valid for kind', (e) => (e.platform = 'android')],
    ['non-string platform', (e) => (e.platform = 1)],
    ['uppercase channel', (e) => (e.channel = 'Stable')],
    ['non-string channel', (e) => (e.channel = 5)],
    ['non-integer build', (e) => (e.min_supported_build = 1.5)],
    ['negative build', (e) => (e.latest_build = -1)],
    ['min above latest', (e) => (e.min_supported_build = 21)],
    [
      'target off allowlist',
      (e) => (e.update_target = 'https://evil.example/'),
    ],
    ['protocol-relative target', (e) => (e.update_target = '//evil.example')],
    ['deprecated_below under min', (e) => (e.deprecated_below_build = 1)],
    ['deprecated_below over latest', (e) => (e.deprecated_below_build = 99)],
    ['non-integer deprecated_below', (e) => (e.deprecated_below_build = 'x')],
    ['bad deprecated_since', (e) => (e.deprecated_since = 'x')],
    ['bad sunset_at', (e) => (e.sunset_at = 'x')],
    [
      'guide that is a javascript url',
      (e) => (e.migration_guide_url = 'javascript:alert(1)'),
    ],
    ['guide that is not a string', (e) => (e.migration_guide_url = 5)],
    [
      'guide on plain http',
      (e) => (e.migration_guide_url = 'http://example.com/x'),
    ],
  ])('refuses an entry with %s', (_n, fn) => {
    expect(parse(entryMutation(fn))).toBeNull();
  });
  it('accepts an https migration guide', () => {
    expect(
      parse(
        entryMutation(
          (e) => (e.migration_guide_url = 'https://docs.example.com/upgrade'),
        ),
      ),
    ).not.toBeNull();
  });
});

describe('isAllowlistedUpdateTarget', () => {
  it('web: same-origin absolute paths only', () => {
    expect(isAllowlistedUpdateTarget('web', 'web', '/reload')).toBe(true);
    expect(isAllowlistedUpdateTarget('web', 'web', '/a/b?c=d')).toBe(true);
    for (const bad of [
      'reload',
      '//evil.example',
      'https://example.com/',
      '/a b',
      '/<x>',
      '/' + 'a'.repeat(600),
      5,
      undefined,
    ]) {
      expect(isAllowlistedUpdateTarget('web', 'web', bad)).toBe(false);
    }
  });
  it('native: the platform store host over plain https only', () => {
    const play = 'https://play.google.com/store/apps/details?id=x';
    expect(isAllowlistedUpdateTarget('native', 'android', play)).toBe(true);
    expect(
      isAllowlistedUpdateTarget(
        'native',
        'ios',
        'https://apps.apple.com/app/id1',
      ),
    ).toBe(true);
    expect(isAllowlistedUpdateTarget('native', 'ios', play)).toBe(false);
    expect(isAllowlistedUpdateTarget('native', 'windows', play)).toBe(false);
    for (const bad of [
      'http://play.google.com/x',
      'https://user:pw@play.google.com/x',
      'https://play.google.com:8443/x',
      'https://play.google.com.evil.example/x',
      'https://play.google.com/<x>',
      'not a url',
      `https://play.google.com/${'a'.repeat(600)}`,
    ]) {
      expect(isAllowlistedUpdateTarget('native', 'android', bad)).toBe(false);
    }
  });
});

describe('loadClientSupportPolicy', () => {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const other = generateKeyPairSync('ed25519');
  const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const pem = (k: typeof publicKey) =>
    k.export({ type: 'spki', format: 'pem' }).toString();

  const bytes = Buffer.from(policyJson());
  const files = (
    over: Record<string, Buffer | Error> = {},
  ): ((p: string) => Buffer) => {
    const base: Record<string, Buffer | Error> = {
      '/p.json': bytes,
      '/sig': Buffer.from(sign(null, bytes, privateKey).toString('base64')),
      '/key.pem': Buffer.from(pem(publicKey)),
      ...over,
    };
    return (path) => {
      const v = base[path];
      if (!v || v instanceof Error) throw v ?? new Error('ENOENT');
      return v;
    };
  };
  const env = (over: Record<string, string | undefined> = {}) => ({
    CLIENT_SUPPORT_POLICY_PATH: '/p.json',
    CLIENT_SUPPORT_POLICY_DIGEST: sha256Digest(bytes),
    CLIENT_SUPPORT_POLICY_SIGNATURE_PATH: '/sig',
    CLIENT_SUPPORT_POLICY_PUBLIC_KEY_PATH: '/key.pem',
    ...over,
  });

  it('is absent without a configured path', () => {
    expect(loadClientSupportPolicy({}, files())).toEqual({ state: 'absent' });
  });
  it('is verified only when digest and Ed25519 signature both check out', () => {
    const load = loadClientSupportPolicy(env(), files());
    expect(load.state).toBe('verified');
    expect(load.state === 'verified' && load.policy.policyDigest).toBe(
      sha256Digest(bytes),
    );
  });
  const reasonOf = (e: ReturnType<typeof env>, f = files()) => {
    const l = loadClientSupportPolicy(e, f);
    return l.state === 'unverified'
      ? { reason: l.reason, hasCandidate: l.candidate !== null }
      : l.state;
  };
  it('unreadable policy file', () => {
    expect(reasonOf(env(), files({ '/p.json': new Error('EACCES') }))).toEqual({
      reason: 'unreadable',
      hasCandidate: false,
    });
  });
  it('malformed policy bytes', () => {
    expect(reasonOf(env(), files({ '/p.json': Buffer.from('{}') }))).toEqual({
      reason: 'malformed',
      hasCandidate: false,
    });
  });
  it('a missing or wrong digest keeps the parsed candidate for logging only', () => {
    expect(reasonOf(env({ CLIENT_SUPPORT_POLICY_DIGEST: undefined }))).toEqual({
      reason: 'digest_mismatch',
      hasCandidate: true,
    });
    expect(
      reasonOf(env({ CLIENT_SUPPORT_POLICY_DIGEST: sha256Digest('other') })),
    ).toEqual({ reason: 'digest_mismatch', hasCandidate: true });
    expect(
      reasonOf(env({ CLIENT_SUPPORT_POLICY_DIGEST: 'sha256:zz' })),
    ).toEqual({ reason: 'digest_mismatch', hasCandidate: true });
  });
  it('a missing signature or key path is signature_missing', () => {
    expect(
      reasonOf(env({ CLIENT_SUPPORT_POLICY_SIGNATURE_PATH: undefined })),
    ).toEqual({ reason: 'signature_missing', hasCandidate: true });
    expect(
      reasonOf(env({ CLIENT_SUPPORT_POLICY_PUBLIC_KEY_PATH: undefined })),
    ).toEqual({ reason: 'signature_missing', hasCandidate: true });
  });
  it('a wrong key, wrong key type, bad signature text or unreadable key is signature_invalid', () => {
    expect(
      reasonOf(env(), files({ '/key.pem': Buffer.from(pem(other.publicKey)) })),
    ).toEqual({
      reason: 'signature_invalid',
      hasCandidate: true,
    });
    expect(
      reasonOf(
        env(),
        files({ '/key.pem': Buffer.from(pem(rsa.publicKey as never)) }),
      ).valueOf(),
    ).toMatchObject({
      reason: 'signature_invalid',
    });
    expect(
      reasonOf(env(), files({ '/sig': Buffer.from('not base64 !!') })),
    ).toMatchObject({ reason: 'signature_invalid' });
    expect(
      reasonOf(env(), files({ '/key.pem': Buffer.from('garbage') })),
    ).toMatchObject({ reason: 'signature_invalid' });
    expect(
      reasonOf(env(), files({ '/sig': new Error('ENOENT') })),
    ).toMatchObject({ reason: 'signature_invalid' });
    const tampered = Buffer.from(
      sign(null, Buffer.from('different'), privateKey).toString('base64'),
    );
    expect(reasonOf(env(), files({ '/sig': tampered }))).toMatchObject({
      reason: 'signature_invalid',
    });
  });
});

describe('readClientIdentity', () => {
  const h = (o: Record<string, string | string[] | undefined> = {}) => ({
    'x-client-platform': 'android',
    'x-client-channel': 'stable',
    'x-client-build': '12',
    ...o,
  });
  it('reads a complete native identity', () => {
    expect(readClientIdentity(h(), false)).toEqual({
      kind: 'native',
      platform: 'android',
      channel: 'stable',
      build: 12,
    });
  });
  it('a verified BFF cookie session is the web portal whatever the header claims', () => {
    expect(
      readClientIdentity(h({ 'x-client-platform': 'android' }), true),
    ).toEqual({
      kind: 'web',
      platform: 'web',
      channel: 'stable',
      build: 12,
    });
  });
  it('accepts an unverified web declaration', () => {
    expect(
      readClientIdentity(h({ 'x-client-platform': 'web' }), false)?.kind,
    ).toBe('web');
  });
  it.each<[string, Record<string, string | string[] | undefined>]>([
    ['missing platform', { 'x-client-platform': undefined }],
    ['missing channel', { 'x-client-channel': undefined }],
    ['missing build', { 'x-client-build': undefined }],
    ['array header', { 'x-client-platform': ['android', 'ios'] }],
    ['oversize header', { 'x-client-channel': 'a'.repeat(33) }],
    ['bad channel', { 'x-client-channel': 'Stable!' }],
    ['non-numeric build', { 'x-client-build': '12a' }],
    ['ten digit build', { 'x-client-build': '1234567890' }],
    ['unknown platform', { 'x-client-platform': 'symbian' }],
  ])('returns null for %s', (_n, over) => {
    expect(readClientIdentity(h(over), false)).toBeNull();
  });
});

describe('decideClientVersion', () => {
  const policy = parse() as ClientSupportPolicy;
  const verified: ClientSupportPolicyLoad = { state: 'verified', policy };
  const web = (build: number) => ({
    kind: 'web' as const,
    platform: 'web',
    channel: 'stable',
    build,
  });
  const native = (build: number) => ({
    kind: 'native' as const,
    platform: 'android',
    channel: 'stable',
    build,
  });

  it('never refuses a request with no identity', () => {
    expect(decideClientVersion(verified, null, NOW, true)).toEqual({
      action: 'pass',
    });
  });
  it('reports (never refuses) an absent policy', () => {
    expect(decideClientVersion({ state: 'absent' }, web(1), NOW, true)).toEqual(
      {
        action: 'pass',
        report: { verified: false, reason: 'policy_absent' },
      },
    );
  });
  it('an unverified policy only logs the would-be outcome', () => {
    const unverified: ClientSupportPolicyLoad = {
      state: 'unverified',
      reason: 'digest_mismatch',
      candidate: policy,
    };
    expect(decideClientVersion(unverified, web(1), NOW, true)).toEqual({
      action: 'pass',
      report: {
        verified: false,
        reason: 'policy_digest_mismatch',
        outcome: 'unsupported',
      },
    });
    expect(
      decideClientVersion(
        { state: 'unverified', reason: 'malformed', candidate: null },
        web(1),
        NOW,
        true,
      ),
    ).toEqual({
      action: 'pass',
      report: {
        verified: false,
        reason: 'policy_malformed',
        outcome: undefined,
      },
    });
  });
  it('a verified policy outside its window refuses no one', () => {
    for (const at of [
      new Date('2025-12-31T00:00:00Z'),
      new Date('2027-01-01T00:00:00Z'),
    ]) {
      expect(decideClientVersion(verified, web(1), at, true)).toEqual({
        action: 'pass',
        report: { verified: true, reason: 'policy_not_live' },
      });
    }
  });
  it('supported builds pass silently', () => {
    expect(decideClientVersion(verified, web(15), NOW, true)).toEqual({
      action: 'pass',
    });
  });
  it('an out-of-window web build is refused with only safe details', () => {
    expect(decideClientVersion(verified, web(1), NOW, true)).toEqual({
      action: 'refuse',
      safeDetails: { minimum_supported_build: 10, update_target: '/reload' },
    });
  });
  it('exempt routes (public pre-auth, release probes) stay reachable for outdated web builds', () => {
    expect(decideClientVersion(verified, web(1), NOW, false)).toEqual({
      action: 'pass',
      report: {
        verified: true,
        reason: 'exempt_route',
        outcome: 'unsupported',
      },
    });
  });
  it('native forced update stays disabled: unsupported native builds are only logged', () => {
    expect(decideClientVersion(verified, native(1), NOW, true)).toEqual({
      action: 'pass',
      report: {
        verified: true,
        reason: 'native_log_only',
        outcome: 'unsupported',
      },
    });
  });
  it('a deprecated build gets deprecation headers, not a refusal', () => {
    const dep = parse(
      entryMutation(
        (e) => (
          (e.deprecated_below_build = 18),
          (e.deprecated_since = '2026-02-01T00:00:00Z')
        ),
      ),
    ) as ClientSupportPolicy;
    const d = decideClientVersion(
      { state: 'verified', policy: dep },
      web(12),
      NOW,
      true,
    );
    expect(d.action).toBe('deprecate');
    expect(
      d.action === 'deprecate' && Object.keys(d.headers).length,
    ).toBeGreaterThan(0);
  });
});
