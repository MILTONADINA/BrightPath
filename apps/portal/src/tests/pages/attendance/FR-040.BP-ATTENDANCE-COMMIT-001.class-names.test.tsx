/**
 * Feature 31 FR-040 (BP-ATTENDANCE-COMMIT-001) on the portal: a teacher who
 * holds the stored capabilities and no role label opens the routed marking
 * screen and sees class names. Only the network is faked. GET /classes is gated
 * on a role label, so the screen must not call it at all.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, configure, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router-dom';
import type { InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ requests: [] as InternalAxiosRequestConfig[] }));

vi.mock('@/lib/api/backend-api-client', async () => {
  const { default: client } = await import('axios');
  return { backendApi: client.create() };
});
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' }, roles: [], profile: { id: 'u1', tenant_id: 't1' },
    isLoading: false, refreshUserData: async () => undefined, hasRole: () => false,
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
import { sharedRoutes } from '@/routes/shared.routes';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import '@/pages/attendance/ConfiguredSessionMark';

configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 60_000 });

const cohort = '11111111-1111-4111-8111-111111111111';
const page = <T,>(data: T[]) => ({
  pagination: 'LIVE_KEYSET', data, meta: { limit: 100, hasMore: false, nextCursor: null },
});

function answer(config: InternalAxiosRequestConfig): unknown {
  const url = config.url ?? '';
  if (url === '/me/capabilities') {
    return {
      release_state: 'ADMITTED', reason_code: 'x', surface: 'portal',
      items: ['BP-ATTENDANCE-SESSION-001', 'BP-ATTENDANCE-COMMIT-001'].map((operation_id) => ({
        operation_id, release_state: 'ADMITTED',
      })),
      meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
    };
  }
  if (url === '/attendance/markable-classes') {
    return page([{ id: cohort, name: 'Grade Four Blue', code: 'G4B', capacity: 40 }]);
  }
  if (url === '/attendance/policies/current') {
    return { id: 'policy-1', configuration: { sessions: [{ id: 'morning' }], statuses: ['PRESENT'] } };
  }
  throw new Error(`Unexpected request: ${url}`);
}

beforeEach(() => {
  h.requests.length = 0;
  window.sessionStorage.clear();
  backendApi.defaults.adapter = async (config) => {
    h.requests.push(config);
    return { data: answer(config), status: 200, statusText: 'OK', headers: {}, config };
  };
});
afterEach(() => {
  cleanup();
  __resetProjectionStoreForTests();
});

describe('BP-ATTENDANCE-COMMIT-001 FR-040 feature 31 class names on the marking screen', () => {
  it('BP-ATTENDANCE-COMMIT-001 FR-040: a teacher with no role label sees class names without the class list route', async () => {
    const router = createMemoryRouter(sharedRoutes, {
      initialEntries: ['/teacher/attendance/configured'],
    });
    render(<QueryClientProvider client={new QueryClient()}><RouterProvider router={router} /></QueryClientProvider>);

    fireEvent.mouseDown(await screen.findByRole('combobox', { name: 'Class' }));

    expect(await screen.findByRole('option', { name: 'Grade Four Blue' })).toBeInTheDocument();
    expect(h.requests.map((request) => request.url)).not.toContain('/classes');
  });
});
