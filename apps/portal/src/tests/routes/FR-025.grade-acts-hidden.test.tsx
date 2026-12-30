/**
 * Feature 01 FR-025-AC-001: the grade screens offer no act that no release row
 * and stored grant admits. The routed `/grades/manager` with its real guard,
 * capability projection and page; only the network and the session are
 * stand-ins.
 */
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

vi.mock('@/lib/api/backend-api-client', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  backendApi: { get, post, put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    profile: { id: 'u1', tenant_id: 'tenant-1', full_name: 'Test User' },
    roles: [],
    hasRole: () => false,
    isLoading: false,
    getCurrentOrganizationId: () => 'school-1',
  }),
}));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: async () => true }) }));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: async () => {} }));

import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import { sharedRoutes } from '@/routes/shared.routes';
import { emittable } from '@/tests/support/capability-stand-in';

const PAGE_LOAD = { timeout: 15_000 };
const scale = {
  version_no: 3,
  spec: { input_unit: 'marks', resolution_places: 0, domain_min: '0', domain_max: '100', rounding: null,
    bands: [{ label: 'All', lower: '0', upper: '100', lower_inclusive: true, upper_inclusive: true, points: '1' }] },
};
const rule = { version_no: 2, treatments: { rounding: 'half_up_2dp' } };

beforeEach(() => {
  __resetProjectionStoreForTests();
  post.mockReset();
  get.mockReset().mockImplementation((url: string) => {
    if (url === '/me/capabilities') {
      return Promise.resolve({ data: {
        release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
        items: [...emittable(['BP-GRADE-PUBLISH-001'])].map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
        meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
      } });
    }
    if (url === '/assessments') return Promise.resolve({ data: [] });
    if (url === '/grades/scale-versions/current') return Promise.resolve({ data: scale });
    if (url === '/grades/gpa-rules/current') return Promise.resolve({ data: rule });
    return Promise.reject(new Error(`unexpected read ${url}`));
  });
});
afterEach(cleanup);

function open() {
  const route = sharedRoutes.find((candidate) => candidate.path === '/grades/manager');
  const element = route?.children?.[0].element as ReactElement;
  const router = createMemoryRouter([{ path: '/grades/manager', element }], { initialEntries: ['/grades/manager'] });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe('BP-BLUEPRINT-0004-R02 FR-025: unadmitted grade acts are not offered', () => {
  it('FR-025-AC-001 shows the scale in force and offers no way to change it', async () => {
    open();
    fireEvent.click(await screen.findByRole('tab', { name: 'Grading scale' }, PAGE_LOAD));
    expect(await screen.findByText(/Version 3 is in force/)).toBeInTheDocument();
    expect(screen.getByText("Changing the grading scale is not available in your school's release.")).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Activate scale version' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Start from this version' })).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(post).not.toHaveBeenCalled();
  }, 30_000);

  it('FR-025-AC-001 shows the GPA rule in force with no activation and no projections', async () => {
    open();
    fireEvent.click(await screen.findByRole('tab', { name: 'GPA rule' }, PAGE_LOAD));
    expect(await screen.findByText(/GPA rule version 2 is in force/)).toBeInTheDocument();
    expect(screen.getByText("Changing the GPA rule is not available in your school's release.")).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Activate GPA rule version' })).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByText(/projection/i)).toBeNull();
    expect(post).not.toHaveBeenCalled();
  }, 30_000);

  it('FR-025-AC-001 a read the release does not offer says so', async () => {
    const answer = get.getMockImplementation()!;
    const { AxiosError, AxiosHeaders } = await import('axios');
    const config = { headers: new AxiosHeaders() };
    get.mockImplementation((url: string) =>
      url === '/grades/scale-versions/current'
        ? Promise.reject(new AxiosError('off', 'ERR_BAD_REQUEST', config, {}, {
            status: 404, statusText: 'Not Found', headers: {}, config,
            data: { error: { code: 'RELEASE.OPERATION.DISABLED', message: 'This operation is not enabled' } },
          }))
        : answer(url));
    open();
    fireEvent.click(await screen.findByRole('tab', { name: 'Grading scale' }, PAGE_LOAD));
    expect(await screen.findByText("This is not available in your school's release.")).toBeInTheDocument();
  }, 30_000);
});
