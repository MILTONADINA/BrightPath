/**
 * INV-SEC-028 / ADR-005 release blocker: a production bundle MUST NOT be able
 * to reach the legacy browser-persisted provider session, whatever build flag
 * is (or is not) set. Production (import.meta.env.PROD) selects the BFF
 * web-session transport unconditionally; the legacy path stays only for
 * non-production dev/test.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type AuthOptions = {
  persistSession?: boolean;
  autoRefreshToken?: boolean;
  detectSessionInUrl?: boolean;
};

const createClientSpy = vi.hoisted(() => vi.fn());

vi.mock('@supabase/supabase-js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@supabase/supabase-js')>();
  return {
    ...actual,
    createClient: (...args: Parameters<typeof actual.createClient>) => {
      createClientSpy(...args);
      return actual.createClient(...args);
    },
  };
});

function configuredAuth(): AuthOptions {
  expect(createClientSpy).toHaveBeenCalledTimes(1);
  const options = createClientSpy.mock.calls[0][2] as { auth: AuthOptions };
  return options.auth;
}

async function loadPortalClient() {
  vi.resetModules();
  createClientSpy.mockClear();
  return vi.importActual<typeof import('@/lib/auth/supabase-client')>(
    '@/lib/auth/supabase-client',
  );
}

describe('production build fails closed to the BFF web session (INV-SEC-028)', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it.each([
    ['the flag is absent', undefined],
    ['the flag is false', 'false'],
    ['the flag is empty', ''],
    ['the flag is misspelled', 'TRUE'],
  ])('selects BFF mode and no persisted provider session in production when %s', async (_label, flag) => {
    vi.stubEnv('PROD', true);
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_ENABLE_BFF_WEB_SESSION', flag);

    const { isBffWebSessionMode } = await import('@/lib/auth/web-session/mode');
    expect(isBffWebSessionMode()).toBe(true);

    await loadPortalClient();
    const auth = configuredAuth();
    expect(auth.persistSession).toBe(false);
    expect(auth.autoRefreshToken).toBe(false);
    expect(auth.detectSessionInUrl).toBe(false);
  });

  it('keeps the legacy path reachable only outside production', async () => {
    vi.stubEnv('PROD', false);
    vi.stubEnv('VITE_ENABLE_BFF_WEB_SESSION', undefined);

    const { isBffWebSessionMode } = await import('@/lib/auth/web-session/mode');
    expect(isBffWebSessionMode()).toBe(false);

    await loadPortalClient();
    expect(configuredAuth().persistSession).toBe(true);
  });

  it('still honours the explicit flag outside production', async () => {
    vi.stubEnv('PROD', false);
    vi.stubEnv('VITE_ENABLE_BFF_WEB_SESSION', 'true');

    await loadPortalClient();
    expect(configuredAuth().persistSession).toBe(false);
  });
});
