import { afterEach, describe, expect, it, vi } from 'vitest';
import { isBffWebSessionMode } from './bff-mode';
import { createMemoryAuthStorage } from './memory-auth-storage';
import { isLegacyCredentialKey, purgeLegacyBrowserSession } from './legacy-session-purge';

afterEach(() => vi.unstubAllGlobals());

describe('FR-004 BFF mode switch and legacy browser session purge', () => {
  it('FR-004 BFF mode is on only for the exact build value', () => {
    expect(isBffWebSessionMode({ VITE_BFF_WEB_SESSION: 'true' })).toBe(true);
    for (const value of [undefined, '', 'false', 'TRUE', '1']) {
      expect(isBffWebSessionMode({ VITE_BFF_WEB_SESSION: value })).toBe(false);
    }
  });

  it('FR-004 removes persisted Supabase sessions and other credential carriers, keeps unrelated keys', () => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('sb-projectref-auth-token', '{"access_token":"x"}');
    localStorage.setItem('sb-projectref-auth-token-code-verifier', 'v');
    localStorage.setItem('supabase.auth.token', 'legacy');
    localStorage.setItem('theme', 'dark');
    sessionStorage.setItem('impersonation_token', 'imp');
    sessionStorage.setItem('analytics_session_id', 'a');

    expect(purgeLegacyBrowserSession()).toBe(4);
    expect(localStorage.getItem('theme')).toBe('dark');
    expect(localStorage.getItem('sb-projectref-auth-token')).toBeNull();
    expect(sessionStorage.getItem('impersonation_token')).toBeNull();
    expect(sessionStorage.getItem('analytics_session_id')).toBe('a');
    expect(purgeLegacyBrowserSession()).toBe(0);
  });

  it('FR-004 a blocked storage purges nothing and never throws', () => {
    const blocked = {
      get length(): number {
        throw new Error('blocked');
      },
      key: () => null,
      removeItem: () => undefined,
    };
    vi.stubGlobal('localStorage', blocked);
    vi.stubGlobal('sessionStorage', blocked);
    expect(purgeLegacyBrowserSession()).toBe(0);
  });

  it('FR-004 only credential-shaped keys are matched', () => {
    expect(isLegacyCredentialKey('sb-abc-auth-token')).toBe(true);
    expect(isLegacyCredentialKey('sb-abc-other')).toBe(false);
    expect(isLegacyCredentialKey('csrf_token')).toBe(true);
  });

  it('FR-004 the in-memory auth storage never touches web storage', () => {
    localStorage.clear();
    const storage = createMemoryAuthStorage();
    storage.setItem('sb-x-auth-token', 'secret-session');
    expect(storage.getItem('sb-x-auth-token')).toBe('secret-session');
    expect(localStorage.length).toBe(0);
    storage.removeItem('sb-x-auth-token');
    expect(storage.getItem('sb-x-auth-token')).toBeNull();
  });
});
