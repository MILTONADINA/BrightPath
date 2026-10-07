/**
 * INV-SEC-028: in web-session mode the roles loader carries no token. It must
 * fetch only for the principal the in-memory web session currently holds and
 * must never cache roles fetched while the shared cookie changed identity.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearRolesCache, fetchRolesWithRetry } from '@/contexts/useProfileManager.roles';
import { supabase } from '@/lib/auth/supabase-client';

const USER = '20000000-0000-4000-8000-0000000000d1';
const OTHER = '20000000-0000-4000-8000-0000000000d2';
const session = vi.hoisted(() => ({ userId: null as string | null }));
const api = vi.hoisted(() => ({
  defaults: { baseURL: '/api/v1' },
  get: vi.fn(),
}));
vi.mock('@/lib/auth/web-session/store', () => ({
  getWebSessionStore: () => ({ currentUserId: () => session.userId }),
}));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

describe('roles loader in web-session mode (INV-SEC-028)', () => {
  beforeAll(() => vi.stubEnv('VITE_ENABLE_BFF_WEB_SESSION', 'true'));
  afterAll(() => vi.unstubAllEnvs());
  beforeEach(() => {
    vi.clearAllMocks();
    clearRolesCache();
    session.userId = USER;
    api.get.mockResolvedValue({ data: { roles: ['teacher'], authorityVersion: `v1:${'b'.repeat(64)}` } });
  });

  it('loads and caches roles through the cookie transport for the current principal only', async () => {
    const result = await fetchRolesWithRetry(USER, undefined, { bypassCache: true });
    expect(result).toEqual({
      data: [{ role: 'teacher' }],
      error: null,
      authorityVersion: `v1:${'b'.repeat(64)}`,
    });
    expect(api.get).toHaveBeenCalledWith('/auth/roles');
    expect(sessionStorage.getItem(`authContext_roles_${USER}`)).toContain('teacher');
    expect(supabase.auth.getSession).not.toHaveBeenCalled();
  });

  it('refuses to fetch for anyone but the in-memory principal', async () => {
    session.userId = OTHER;
    const result = await fetchRolesWithRetry(USER, undefined, { bypassCache: true });
    expect(result.data).toEqual([]);
    expect(api.get).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(`authContext_roles_${USER}`)).toBeNull();
  });

  it('discards roles fetched while the shared cookie changed identity', async () => {
    api.get.mockImplementation(async () => {
      session.userId = OTHER; // another tab signed in as someone else mid-flight
      return { data: { roles: ['admin'] } };
    });
    const result = await fetchRolesWithRetry(USER, undefined, { bypassCache: true });
    expect(result.data).toEqual([]);
    expect(sessionStorage.getItem(`authContext_roles_${USER}`)).toBeNull();
  });
});
