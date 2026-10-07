/**
 * INV-SEC-028: identity reads in web-session mode come from the server-
 * confirmed in-memory principal, never from a provider session, and carry no
 * credential; ceremonies that ride the legacy Bearer path are refused.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { guardBrowserAuth } from '@/lib/auth/web-session/supabase-guard';
import { getAuthenticatedUserId } from '@/lib/api/authenticated-user';
import { startImpersonation } from '@/lib/auth/impersonation';
import { backendApi } from '@/lib/api/backendApi';

const USER = '20000000-0000-4000-8000-0000000000e1';
const state = vi.hoisted(() => ({
  status: 'signed-in' as 'signed-in' | 'signed-out',
}));
vi.mock('@/lib/auth/web-session/store', () => ({
  getWebSessionStore: () => ({
    snapshot: () =>
      state.status === 'signed-in'
        ? {
            status: 'signed-in',
            principal: {
              userId: '20000000-0000-4000-8000-0000000000e1',
              email: 'teacher@school.example',
              tenantId: '30000000-0000-4000-8000-0000000000e1',
              scope: 'tenant',
              mustChangePassword: false,
            },
          }
        : { status: 'signed-out', principal: null },
    currentUserId: () =>
      state.status === 'signed-in' ? '20000000-0000-4000-8000-0000000000e1' : null,
  }),
}));
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { post: vi.fn(), get: vi.fn(), defaults: { baseURL: '/api/v1' } },
}));

describe('web-session identity reads (INV-SEC-028)', () => {
  const fetchSpy = vi.fn(async () => new Response('{}', { status: 500 }));
  beforeAll(() => vi.stubEnv('VITE_ENABLE_BFF_WEB_SESSION', 'true'));
  afterAll(() => vi.unstubAllEnvs());
  beforeEach(() => {
    vi.clearAllMocks();
    state.status = 'signed-in';
  });

  it('answers getUser() from the confirmed principal without network or credentials', async () => {
    const client = guardBrowserAuth(
      createClient('https://project.supabase.example', 'publishable-key', {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        global: { fetch: fetchSpy },
      }),
    );
    const signedIn = await client.auth.getUser();
    expect(signedIn.error).toBeNull();
    expect(signedIn.data.user).toMatchObject({ id: USER, email: 'teacher@school.example' });
    expect(JSON.stringify(signedIn)).not.toMatch(/token|eyJ/i);
    state.status = 'signed-out';
    const signedOut = await client.auth.getUser();
    expect(signedOut.data.user).toBeNull();
    expect(signedOut.error).toMatchObject({ name: 'AuthSessionMissingError' });
    expect((await client.auth.getSession()).data.session).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('derives the authenticated user id from the principal', async () => {
    await expect(getAuthenticatedUserId()).resolves.toBe(USER);
    state.status = 'signed-out';
    await expect(getAuthenticatedUserId()).resolves.toBeNull();
  });

  it('refuses to start impersonation, an open ceremony in web-session mode', async () => {
    await expect(startImpersonation(USER, 'support')).rejects.toMatchObject({
      name: 'WebSessionCeremonyUnavailableError',
      method: 'impersonation',
    });
    expect(backendApi.post).not.toHaveBeenCalled();
  });
});
