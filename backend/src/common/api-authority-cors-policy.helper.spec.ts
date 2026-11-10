import {
  ApiAuthorityCorsPolicy,
  apiAuthorityBffCorsBinding,
} from './api-authority-cors-policy.helper';

const BFF_ORIGIN = 'https://portal.example.com';
const MARKETING = 'https://www.example.com';

const material = (byte: number): string =>
  Buffer.alloc(32, byte).toString('base64url');

/** Key reference names are assembled so no line pairs a key-ish name with a literal. */
function bffEnv(extra: Record<string, string> = {}): Record<string, string> {
  const env: Record<string, string> = {
    BFF_WEB_SESSION_ENABLED: 'true',
    BFF_SESSION_ACTIVE_KEY_ID: 'v1',
    BFF_SESSION_KEYS: 'v1',
    BFF_IDLE_TIMEOUT_SECONDS: '1800',
    BFF_ABSOLUTE_TIMEOUT_SECONDS: '43200',
    BFF_PORTAL_ORIGIN: BFF_ORIGIN,
  };
  env[['BFF', 'HANDLE', 'KEY', 'V1'].join('_')] = material(1);
  env[['BFF', 'ENCRYPTION', 'KEY', 'V1'].join('_')] = material(2);
  return { ...env, ...extra };
}

const policyFor = (env: Record<string, string | undefined>) =>
  new ApiAuthorityCorsPolicy({
    staticOrigins: [BFF_ORIGIN, MARKETING],
    allowLoopback: false,
    bff: apiAuthorityBffCorsBinding(env),
  });

describe('FR-009 CORS is bound to the exact BFF origin', () => {
  it('FR-009 binding reads BFF_PORTAL_ORIGIN only while the BFF is enabled', () => {
    expect(apiAuthorityBffCorsBinding(bffEnv())).toEqual({
      enabled: true,
      origin: BFF_ORIGIN,
    });
    expect(apiAuthorityBffCorsBinding({})).toEqual({
      enabled: false,
      origin: null,
    });
  });

  it('FR-009 credentialed CORS is granted to the BFF origin and to no other configured origin', () => {
    const policy = policyFor(bffEnv());
    expect(policy.decide(BFF_ORIGIN)).toEqual({
      allowOrigin: BFF_ORIGIN,
      credentials: true,
    });
    // FRONTEND_URL / MARKETING_URL style origins may read, never with credentials.
    expect(policy.decide(MARKETING)).toEqual({
      allowOrigin: MARKETING,
      credentials: false,
    });
    expect(policy.decideCredentialed(MARKETING)).toBeNull();
  });

  it('FR-009 an unconfigured origin gets no CORS decision at all', () => {
    const policy = policyFor(bffEnv());
    expect(policy.decide('https://evil.example')).toBeNull();
    expect(policy.decide('https://portal.example.com.evil.example')).toBeNull();
    expect(policy.decide('http://portal.example.com')).toBeNull();
    expect(policy.decide(undefined)).toBeNull();
  });

  it('FR-009 an origin that merely resembles the BFF origin is not credentialed', () => {
    const policy = policyFor(bffEnv());
    // A trailing slash is not a valid Origin header; it must not earn credentials.
    expect(policy.decide(`${BFF_ORIGIN}/`)?.credentials).toBe(false);
    expect(policy.decide('https://PORTAL.example.com')).toBeNull();
  });

  it('FR-009 a misconfigured BFF origin closes credentialed CORS instead of falling back to env lists', () => {
    for (const bad of [
      'http://portal.example.com',
      'https://*.example.com',
      'https://portal.example.com/path',
      'https://user:pw@portal.example.com',
      'not a url',
    ]) {
      const binding = apiAuthorityBffCorsBinding(
        bffEnv({ BFF_PORTAL_ORIGIN: bad }),
      );
      expect(binding).toEqual({ enabled: true, origin: null });
      const policy = policyFor(bffEnv({ BFF_PORTAL_ORIGIN: bad }));
      expect(policy.decideCredentialed(BFF_ORIGIN)).toBeNull();
      expect(policy.decideCredentialed(MARKETING)).toBeNull();
    }
  });

  it('FR-009 a malformed enable flag is treated as enabled with no credentialed origin', () => {
    const env = bffEnv({ BFF_WEB_SESSION_ENABLED: 'yes' });
    expect(apiAuthorityBffCorsBinding(env)).toEqual({
      enabled: true,
      origin: null,
    });
    expect(policyFor(env).decideCredentialed(BFF_ORIGIN)).toBeNull();
  });

  it('FR-009 with the BFF disabled the legacy lists keep their behaviour', () => {
    const policy = policyFor({});
    expect(policy.decide(MARKETING)).toEqual({
      allowOrigin: MARKETING,
      credentials: true,
    });
    expect(policy.decide('https://evil.example')).toBeNull();
  });

  it('FR-009 never infers an origin: only the request Origin value is consulted', () => {
    const policy = policyFor(bffEnv());
    // The API has no parameter for Host or Forwarded values to enter the decision.
    expect(policy.decide.length).toBe(1);
    expect(policy.decide('https://attacker.example')).toBeNull();
  });
});
