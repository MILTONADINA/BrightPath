import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ get: vi.fn() }));
const fetchSpy = vi.hoisted(() => vi.fn());

vi.mock('@/lib/bff/bff-mode', () => ({ isBffWebSessionMode: () => true }));
vi.mock('@/lib/api/auth/web-session', () => ({
  currentWebSessionPrincipal: () => ({
    userId: 'user-a',
    tenantId: 't-1',
    role: 'teacher',
    mustChangePassword: false,
    assurance: 'aal1',
    mfaRequired: false,
  }),
}));
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: api.get, defaults: { baseURL: '/api/v1' } },
}));
vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: { auth: { getSession: vi.fn() } },
}));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { fetchRolesWithRetry } from '@/contexts/useProfileManager.roles';
import { supabase } from '@/lib/auth/supabase-client';

describe('FR-004 role fetch in BFF mode', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    vi.stubGlobal('fetch', fetchSpy);
  });

  it('FR-004 reads roles through the cookie with no token and no provider session', async () => {
    fetchSpy.mockResolvedValue({
      ok: true,
      json: async () => ({ data: { roles: ['teacher'], authorityVersion: `v1:${'a'.repeat(64)}` } }),
    });
    const result = await fetchRolesWithRetry('user-a', undefined, { bypassCache: true });
    expect(api.get).not.toHaveBeenCalled();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(String(url)).toContain('/auth/roles');
    expect(init.credentials).toBe('include');
    expect(JSON.stringify(init.headers).toLowerCase()).not.toContain('authorization');
    expect(supabase.auth.getSession).not.toHaveBeenCalled();
    expect(result.error).toBeNull();
    expect(JSON.stringify(result.data)).toContain('teacher');
    expect(result.authorityVersion).toBe(`v1:${'a'.repeat(64)}`);
  });

  it('FR-004 a failing roles call returns no roles and an error instead of caching', async () => {
    fetchSpy.mockResolvedValue({ ok: false, status: 403, json: async () => ({}) });
    const result = await fetchRolesWithRetry('user-a', undefined, { bypassCache: true });
    expect(result.data).toEqual([]);
    expect(result.error).toBeInstanceOf(Error);
    expect(sessionStorage.getItem('authContext_roles_user-a')).toBeNull();
  });
});
