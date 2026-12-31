import { describe, expect, it, vi } from 'vitest';
import { API_OPERATIONS } from '@brightpath/shared/api';

const wire = vi.hoisted(() => ({ requests: [] as Array<{
  method: string | undefined;
  path: string;
  withCredentials: boolean | undefined;
  authorization: unknown;
  body: unknown;
  query: unknown;
}> }));
vi.mock('@/lib/api/backendApi', async () => {
  const { createAuthenticatedApiClient } = await import('@brightpath/shared/api');
  const backendApi = createAuthenticatedApiClient({
    baseURL: '/api/v1',
    timeout: 30_000,
    cookieSession: {
      getCsrfToken: async () => null,
      refreshSession: async () => false,
    },
  });
  backendApi.defaults.adapter = async (config) => {
    wire.requests.push({
      method: config.method,
      path: `${config.baseURL}${config.url}`,
      withCredentials: config.withCredentials,
      authorization: config.headers.Authorization,
      body: config.data,
      query: config.params,
    });
    return { config, status: 200, statusText: 'OK', headers: {}, data: [
      { key: 'test-flag', name: 'Test flag', enabled: false, default_enabled: true,
        has_override: true, description: null },
    ] };
  };
  return { backendApi };
});
vi.mock('@/hooks/useFeatureFlag', () => ({ useFeatureFlag: vi.fn() }));
import { featureFlags } from '@/lib/featureFlags';

describe('J075 generated client to BFF handoff', () => {
  it('sends the generated GET path exactly once with cookies, no bearer or caller-selected tenant', async () => {
    const flags = await featureFlags.getAll();
    expect(wire.requests).toEqual([{
      method: 'get',
      path: API_OPERATIONS.FeatureFlagsController_getAllFlags.path,
      withCredentials: true,
      authorization: undefined,
      body: undefined,
      query: undefined,
    }]);
    expect(wire.requests[0].path).toBe('/api/v1/feature-flags');
    expect(flags[0]).toMatchObject({ key: 'test-flag', value: false });
  });
});
