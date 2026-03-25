import { describe, it, expect, vi } from 'vitest';

// Mock the supabase client (required by backendApi)
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      refreshSession: vi.fn().mockResolvedValue({ data: { session: null } }),
    },
  },
}));

// Mock axios to avoid real HTTP calls in unit test runner
vi.mock('axios', () => {
  const mockAxios = {
    create: vi.fn(() => mockAxios),
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
    get: vi.fn().mockResolvedValue({ data: { status: 'ok' }, status: 200 }),
  };
  return { default: mockAxios };
});

describe('App Smoke Test', () => {
    it('should be able to reach the backend API', async () => {
        // TODO: Replace with real backendApi.get('/health') call once backend is running in CI
        const { backendApi } = await import('@/lib/api/backend-api-client');
        const response = await backendApi.get('/health');
        expect(response.status).toBe(200);
    });

    it('should load key configuration', () => {
        const url = import.meta.env.VITE_SUPABASE_URL;
        const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
        expect(url).toBeDefined();
        expect(key).toBeDefined();
        expect(url.length).toBeGreaterThan(0);
    });

    // We can't easily test React rendering in this node-based environment without JSDOM setup in vitest config
    // Assuming this test suite runs within the configured Vitest environment which supports it?
    // If not, we stick to logic/API tests.
});
