import { loadBffConfig } from './bff-config.helper';
import { createBffWebSessionRuntime } from './bff-web-session.runtime';
import { BffSessionLifecycle } from './bff-session-lifecycle.helper';
import { BffProviderExchange } from './bff-provider-exchange.helper';

jest.mock('./bff-session-lifecycle.helper', () => ({
  BffSessionLifecycle: jest.fn(),
}));
jest.mock('./bff-provider-exchange.helper', () => ({
  BffProviderExchange: jest.fn(),
}));

const settings = {
  BFF_WEB_SESSION_ENABLED: 'true',
  BFF_SESSION_ACTIVE_KEY_ID: 'v1',
  BFF_SESSION_KEYS: 'v1',
  BFF_HANDLE_KEY_V1: Buffer.alloc(32, 1).toString('base64url'),
  BFF_ENCRYPTION_KEY_V1: Buffer.alloc(32, 2).toString('base64url'),
  BFF_IDLE_TIMEOUT_SECONDS: '900',
  BFF_ABSOLUTE_TIMEOUT_SECONDS: '3600',
  BFF_PORTAL_ORIGIN: 'https://portal.example.test',
  SUPABASE_URL: 'https://identity.example.test',
  SUPABASE_INTERNAL_URL: 'https://identity.example.test',
  SUPABASE_ANON_KEY: 'test-key-1',
  BFF_LOGIN_ATTEMPT_SECONDS: '45',
  BFF_REFRESH_ATTEMPT_SECONDS: '20',
  BFF_PROVIDER_TIMEOUT_MS: '5000',
};
const db = { $queryRaw: jest.fn() };
const strategy = {
  validateProviderAccessToken: jest.fn(),
  applyBrowserSupportElevation: jest.fn(),
};
function build(patch: Record<string, string | undefined> = {}) {
  const env = { ...settings, ...patch };
  return createBffWebSessionRuntime(loadBffConfig(env), env, db, strategy);
}

describe('F-040 BFF consumes required attempt and timeout policy', () => {
  beforeEach(() => jest.clearAllMocks());
  for (const name of [
    'BFF_LOGIN_ATTEMPT_SECONDS',
    'BFF_REFRESH_ATTEMPT_SECONDS',
    'BFF_PROVIDER_TIMEOUT_MS',
  ]) {
    it.each([
      undefined,
      '',
      '  \t',
      '0',
      '-1',
      '1.5',
      '01',
      '9007199254740992',
    ])(
      `refuses missing or invalid ${name} (%p) before composition`,
      (value) => {
        expect(() => build({ [name]: value })).toThrow(
          `Invalid BFF configuration: ${name}`,
        );
        expect(BffProviderExchange).not.toHaveBeenCalled();
        expect(BffSessionLifecycle).not.toHaveBeenCalled();
        expect(db.$queryRaw).not.toHaveBeenCalled();
      },
    );
  }
  it.each([
    ['BFF_LOGIN_ATTEMPT_SECONDS', '301'],
    ['BFF_REFRESH_ATTEMPT_SECONDS', '31'],
    ['BFF_PROVIDER_TIMEOUT_MS', '10001'],
  ])('rejects %s above the approved bound', (name, value) => {
    expect(() => build({ [name]: value })).toThrow(
      `Invalid BFF configuration: ${name}`,
    );
  });
  it('hands exact configured milliseconds to the lifecycle and provider', () => {
    expect(build()).not.toBeNull();
    expect(BffProviderExchange).toHaveBeenCalledWith(
      'https://identity.example.test',
      'test-key-1',
      5000,
      expect.any(Function),
    );
    expect(BffSessionLifecycle).toHaveBeenCalledWith(
      db,
      expect.anything(),
      expect.anything(),
      strategy,
      expect.anything(),
      {
        idleMs: 900000,
        absoluteMs: 3600000,
        loginAttemptMs: 45000,
        refreshAttemptMs: 20000,
      },
    );
  });
  it('does not read dependent policy when disabled', () => {
    expect(
      build({
        BFF_WEB_SESSION_ENABLED: 'false',
        BFF_LOGIN_ATTEMPT_SECONDS: undefined,
        BFF_REFRESH_ATTEMPT_SECONDS: '',
        BFF_PROVIDER_TIMEOUT_MS: ' ',
      }),
    ).toBeNull();
  });
});
