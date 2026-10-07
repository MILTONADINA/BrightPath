/**
 * INV-SEC-028: the portal's real backendApi module selects the same-origin
 * cookie transport in web-session mode and keeps the legacy transport by
 * default. Requests are answered by an axios adapter (no network).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AxiosAdapter, AxiosInstance, AxiosResponse } from 'axios';
import { supabase } from '@/lib/auth/supabase-client';

const store = vi.hoisted(() => ({
  getCsrfToken: vi.fn(async () => 'C'.repeat(43)),
  reloadCsrfToken: vi.fn(async () => 'D'.repeat(43)),
  refresh: vi.fn(async () => true),
}));
vi.mock('@/lib/auth/web-session/store', () => ({ getWebSessionStore: () => store }));
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));

function record(client: AxiosInstance) {
  const seen: Array<{ method: string; url: string; headers: Record<string, unknown> }> = [];
  const adapter: AxiosAdapter = async (config) => {
    seen.push({
      method: String(config.method).toUpperCase(),
      url: `${config.baseURL ?? ''}${config.url ?? ''}`,
      headers: { ...(config.headers?.toJSON?.() ?? {}) },
    });
    return { data: {}, status: 200, statusText: 'OK', headers: {}, config, request: {} } as AxiosResponse;
  };
  client.defaults.adapter = adapter;
  return seen;
}

describe('portal backendApi transport selection (INV-SEC-028)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    sessionStorage.clear();
  });

  it('uses the same-origin cookie transport with CSRF and no Authorization in web-session mode', async () => {
    vi.stubEnv('VITE_ENABLE_BFF_WEB_SESSION', 'true');
    vi.stubEnv('VITE_API_URL', 'https://brightpath-backend-delta.vercel.app/api/v1');
    vi.resetModules();
    const { backendApi } = await import('@/lib/api/backend-api-client');
    const seen = record(backendApi);
    sessionStorage.setItem('impersonation_token', 'impersonation-canary');
    await backendApi.get('/students');
    await backendApi.post('/attendance', {});
    expect(backendApi.defaults.baseURL).toBe('/api/v1');
    expect(backendApi.defaults.withCredentials).toBe(false);
    expect(seen.map((s) => [s.method, s.url, s.headers['X-BP-CSRF']])).toEqual([
      ['GET', '/api/v1/students', undefined],
      ['POST', '/api/v1/attendance', 'C'.repeat(43)],
    ]);
    for (const request of seen) {
      expect(Object.keys(request.headers).map((h) => h.toLowerCase())).not.toContain('authorization');
      expect(request.headers['X-Impersonation-Token']).toBeUndefined();
    }
    expect(supabase.auth.getSession).not.toHaveBeenCalled();
    expect(supabase.auth.refreshSession).not.toHaveBeenCalled();
  });

  it('keeps the legacy Bearer transport by default (the documented ADR-005 non-conformance)', async () => {
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: { access_token: 'legacy-access' } },
      error: null,
    } as never);
    const { backendApi } = await import('@/lib/api/backend-api-client');
    const seen = record(backendApi);
    await backendApi.post('/attendance', {});
    expect(seen[0].headers.Authorization).toBe('Bearer legacy-access');
    expect(seen[0].headers['X-BP-CSRF']).toBeUndefined();
    expect(store.getCsrfToken).not.toHaveBeenCalled();
  });
});
