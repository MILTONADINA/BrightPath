/** Adapted from #521: the final cookie cutover constructs no provider SDK. */
import { afterEach, describe, expect, it, vi } from 'vitest';
const { createClient } = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock('@supabase/supabase-js', () => ({ createClient }));
vi.unmock('@/lib/auth/supabase-client');

describe('portal has no provider session or credential storage', () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); createClient.mockClear(); });
  it.each(['bff', 'legacy', 'supabase-direct-transitional', 'off'])(
    'never constructs an SDK even for a stale mode setting (%s)', async (mode) => {
      vi.stubEnv('VITE_PORTAL_SESSION_MODE', mode);
      localStorage.setItem('sb-fixture-auth-token', 'seeded-provider-canary');
      sessionStorage.setItem('supabase.auth.token', 'seeded-provider-canary');
      localStorage.setItem('bp.theme', 'dark');
      const { supabase } = await import('@/lib/auth/supabase-client');
      expect(createClient).not.toHaveBeenCalled();
      expect(() => supabase.auth).toThrow(/disabled/i);
      expect(localStorage.getItem('sb-fixture-auth-token')).toBeNull();
      expect(sessionStorage.getItem('supabase.auth.token')).toBeNull();
      expect(localStorage.getItem('bp.theme')).toBe('dark');
    },
  );
});
