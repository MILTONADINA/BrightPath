import { loadBffConfig, BffConfigError } from './bff-config.helper';
import { createBffWebSessionRuntime } from './bff-web-session.runtime';

const key = (fill: number) => Buffer.alloc(32, fill).toString('base64url');
const enabled = (patch: Record<string, string | undefined> = {}) => ({
  BFF_WEB_SESSION_ENABLED: 'true',
  BFF_SESSION_ACTIVE_KEY_ID: 'v1',
  BFF_SESSION_KEYS: 'v1',
  BFF_HANDLE_KEY_V1: key(1),
  BFF_ENCRYPTION_KEY_V1: key(2),
  BFF_IDLE_TIMEOUT_SECONDS: '900',
  BFF_ABSOLUTE_TIMEOUT_SECONDS: '3600',
  BFF_PORTAL_ORIGIN: 'https://portal.brightpath.example',
  SUPABASE_URL: 'https://identity.brightpath.example',
  SUPABASE_ANON_KEY: key(3),
  ...patch,
});
const strategy = { validateProviderAccessToken: jest.fn() };
const db = { $queryRaw: jest.fn() };
const ceremonies = {
  invitations: { emailFor: jest.fn() },
  users: { idFor: jest.fn() },
  acceptance: { acceptInvitation: jest.fn() },
  admin: { setPassword: jest.fn() },
};

describe('createBffWebSessionRuntime (ADR-005 activation, INV-SEC-035)', () => {
  it('is null when disabled and never reads key, origin or provider variables', () => {
    const env = {
      BFF_WEB_SESSION_ENABLED: 'false',
      BFF_PORTAL_ORIGIN: 'not a url',
    };
    const runtime = createBffWebSessionRuntime(
      loadBffConfig(env),
      env,
      db,
      strategy,
      ceremonies,
    );
    expect(runtime).toBeNull();
  });

  it('composes the tested building blocks when enabled', () => {
    const env = enabled();
    const runtime = createBffWebSessionRuntime(
      loadBffConfig(env),
      env,
      db,
      strategy,
      ceremonies,
    );
    expect(runtime).not.toBeNull();
    expect(typeof runtime!.setup.complete).toBe('function');
    expect(typeof runtime!.mfa.elevate).toBe('function');
    expect(runtime!.idleMs).toBe(900_000);
    expect(typeof runtime!.policy.csrfToken).toBe('function');
    expect(typeof runtime!.lifecycle.refresh).toBe('function');
  });

  it.each([
    [['BFF_PORTAL_ORIGIN'], { BFF_PORTAL_ORIGIN: 'http://portal.example' }],
    [['BFF_PORTAL_ORIGIN'], { BFF_PORTAL_ORIGIN: 'https://portal.example/' }],
    [['BFF_PORTAL_ORIGIN'], { BFF_PORTAL_ORIGIN: undefined }],
    // The provider exchange validates its URL and key as one unit.
    [['SUPABASE_URL', 'SUPABASE_ANON_KEY'], { SUPABASE_ANON_KEY: undefined }],
    [
      ['SUPABASE_URL', 'SUPABASE_ANON_KEY'],
      { SUPABASE_URL: 'https://identity.example/' },
    ],
  ])('refuses boot naming only %j when it is invalid', (variables, patch) => {
    const env = enabled(patch);
    let thrown: unknown;
    try {
      createBffWebSessionRuntime(
        loadBffConfig(env),
        env,
        db,
        strategy,
        ceremonies,
      );
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(BffConfigError);
    expect((thrown as BffConfigError).variables).toEqual(variables);
    expect(String((thrown as Error).message)).not.toContain(key(3));
  });
});
