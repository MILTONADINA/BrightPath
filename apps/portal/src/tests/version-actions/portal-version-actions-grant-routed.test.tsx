/**
 * J046, J047, J048 — supersede a cohort version, supersede a staff assignment and
 * end one, through the routed screens (features/feature-31-record-boundaries.md
 * FR-001, FR-005; feature 41 FR-009). Route element, guard, capability
 * projection, page and form are the real ones; only the network and the
 * signed-in session are stand-ins.
 *
 * The person holds no legacy role label: admission comes only from what
 * GET /me/capabilities publishes for a stored grant. Each published list is read
 * from the generated file (the real catalogue), never typed here.
 */
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';

const transport = vi.hoisted(() => ({ get: vi.fn(), request: vi.fn(), post: vi.fn() }));
const session = vi.hoisted(() => ({
  auth: {
    user: { id: 'person-1' },
    profile: { id: 'person-1', tenant_id: 'tenant-1', full_name: 'Test User', onboarding_complete: true },
    roles: [] as Array<{ role: string }>,
    hasRole: () => false,
    hasAnyRole: () => false,
    isLoading: false,
    getCurrentOrganizationId: () => 'school-1',
  },
}));
vi.mock('@/lib/backend-api', () => ({ backendApi: transport }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => session.auth }));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: async () => true }) }));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: async () => {} }));

import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import { ACADEMIC_VERSION_PATHS, academicVersionRoutes } from '@/routes/academic-versions.routes';
import published from '@/tests/support/capability-ids.generated.json';
import { NEXT, scenarios, type Scenario } from '@/tests/version-actions/version-action-fixtures';

const PAGE_LOAD = { timeout: 15_000 };
const SLOW = 30_000;

/** The server's answers for one person whose stored grant publishes `ids`. */
function serve(scenario: Scenario, ids: string[]) {
  transport.get.mockImplementation((url: string) => {
    if (url === '/me/capabilities') {
      return Promise.resolve({ data: {
        release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
        items: ids.map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
        meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
      } });
    }
    return Promise.resolve({ data: { data: [scenario.row], meta: { complete: true, hasMore: false } } });
  });
  transport.request.mockResolvedValue({
    data: { success: true, data: { ...scenario.row, ...scenario.expected, id: NEXT, version_no: 2 } },
  });
}

function open(path: string) {
  const route = academicVersionRoutes.find((candidate) => candidate.path === path);
  const element = route?.children?.[0].element as ReactElement;
  const router = createMemoryRouter(
    [{ path, element }, { path: '*', element: <p>Sent away</p> }],
    { initialEntries: [path] },
  );
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

const PATHS: Record<string, string> = {
  J046: ACADEMIC_VERSION_PATHS.cohorts,
  J047: ACADEMIC_VERSION_PATHS.assignments,
  J048: ACADEMIC_VERSION_PATHS.assignments,
};

beforeEach(() => {
  transport.get.mockReset();
  transport.request.mockReset();
  __resetProjectionStoreForTests();
});
afterEach(cleanup);

for (const scenario of scenarios.filter((candidate) => candidate.id in PATHS)) {
  describe(`${scenario.id} through ${PATHS[scenario.id]}`, () => {
    it('a school administrator grant reaches the action and sends it', async () => {
      serve(scenario, published.staging.school_administrator);
      open(PATHS[scenario.id]);
      fireEvent.click(await screen.findByRole('button', { name: scenario.label }, PAGE_LOAD));
      const form = screen.getByRole('form', { name: scenario.label });
      for (const [label, value] of scenario.changes) {
        fireEvent.change(within(form).getByLabelText(label), { target: { value } });
      }
      fireEvent.submit(form);
      expect(await within(form).findByText(/version 2 confirmed/)).toBeInTheDocument();
      expect(transport.request).toHaveBeenCalledTimes(1);
      expect(transport.request.mock.calls[0][0]).toMatchObject({ method: 'POST', url: scenario.url });
    }, SLOW);

    it('a teacher grant is sent away and nothing is sent', async () => {
      serve(scenario, published.staging.teacher);
      open(PATHS[scenario.id]);
      expect(await screen.findByText('Sent away', {}, PAGE_LOAD)).toBeInTheDocument();
      await waitFor(() => expect(screen.queryByRole('button', { name: scenario.label })).not.toBeInTheDocument());
      expect(transport.request).not.toHaveBeenCalled();
    }, SLOW);
  });
}
