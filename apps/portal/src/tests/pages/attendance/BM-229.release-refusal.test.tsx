/**
 * BM-229 (verdict finding F2): the routed marking screen in a release build. A
 * read the release does not offer says so and offers no retry. The real route
 * table, guard, capability projection and lazy page run; the session, the page
 * chrome and the HTTP transport are stood in for.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, configure, render, screen } from '@testing-library/react';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router-dom';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ refusedUrl: '', status: 0, code: '' }));

vi.mock('@/lib/api/backend-api-client', async () => {
  const { default: client } = await import('axios');
  return { backendApi: client.create() };
});
// A grant-only principal: no role label, so only the capability projection opens the page.
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' }, roles: [], profile: { id: 'u1', tenant_id: 't1' },
    isLoading: false, refreshUserData: async () => undefined, hasRole: () => false, hasAnyRole: () => false,
  }),
}));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: async () => true, isLoading: false }) }));
vi.mock('@/lib/api/hod', () => ({ fetchHodCapabilities: async () => ({}) }));
vi.mock('@/hooks/useOnboardingStatus', () => ({
  useOnboardingStatus: () => ({ isLoading: false, shouldRedirect: false, redirectPath: null, error: null, refetch: () => undefined }),
}));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: async () => undefined }));
vi.mock('@/components/layout/RoleBasedLayout', () => ({ RoleBasedLayout: () => <Outlet /> }));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' }, isLoading: false }),
}));

import { backendApi } from '@/lib/api/backendApi';
import { teacherRoutes } from '@/routes/teacher.routes';
import { sharedRoutes } from '@/routes/shared.routes';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
// Loaded up front so the route's lazy import resolves at once.
import '@/pages/attendance/ConfiguredSessionMark';
import { emittable } from '@/tests/support/capability-stand-in';

configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 60_000 });

const RELEASE_COPY = "This is not available in your school's release.";

function answer(url: string): unknown {
  if (url === '/me/capabilities') {
    return {
      release_state: 'ADMITTED', reason_code: 'x', surface: 'portal',
      items: [...emittable(['BP-ATTENDANCE-SESSION-001'])].map((operation_id) => ({ operation_id, release_state: 'ADMITTED' })),
      meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
    };
  }
  if (url === '/attendance/policies/current') {
    return { id: 'policy-1', configuration: { sessions: [{ id: 'morning' }], statuses: ['PRESENT', 'ABSENT'] } };
  }
  if (url === '/attendance/markable-classes') {
    return { data: [], meta: { limit: 100, hasMore: false, nextCursor: null } };
  }
  throw new Error(`Unexpected request: ${url}`);
}

beforeEach(() => {
  window.sessionStorage.clear();
  backendApi.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    if (config.url !== h.refusedUrl) {
      return { data: answer(config.url ?? ''), status: 200, statusText: 'OK', headers: {}, config };
    }
    // The body the global exception filter sends.
    const data = { success: false, data: null, error: { code: h.code, message: 'refused' } };
    throw new AxiosError('refused', 'ERR_BAD_RESPONSE', config, null, {
      data, status: h.status, statusText: '', headers: {}, config,
    });
  };
});
afterEach(() => {
  cleanup();
  __resetProjectionStoreForTests();
});

function openRouted(path: string) {
  const router = createMemoryRouter([...teacherRoutes, ...sharedRoutes], { initialEntries: [path] });
  render(<QueryClientProvider client={new QueryClient()}><RouterProvider router={router} /></QueryClientProvider>);
}

const PATHS = ['/teacher/attendance/configured', '/attendance/configured/mark'];
const REFUSALS = [
  ['RELEASE.OPERATION.DISABLED', 404],
  ['RELEASE_AUTHORITY_UNAVAILABLE', 503],
] as const;
const READS = ['/attendance/markable-classes', '/attendance/policies/current'];
const CASES = PATHS.flatMap((path) =>
  READS.flatMap((url) => REFUSALS.map(([code, status]) => ({ path, url, code, status }))),
);

describe('BM-229 the routed marking screen in a release build', () => {
  it.each(CASES)('$path says $url refused with $code is not in the release', async ({ path, url, code, status }) => {
    Object.assign(h, { refusedUrl: url, code, status });
    openRouted(path);
    expect(await screen.findByText(/This is not available|Could not load/)).toHaveTextContent(RELEASE_COPY);
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it('keeps any other coded failure as a failed read with a retry', async () => {
    Object.assign(h, { refusedUrl: '/attendance/markable-classes', code: 'INTERNAL_SERVER_ERROR', status: 500 });
    openRouted(PATHS[0]);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
});
