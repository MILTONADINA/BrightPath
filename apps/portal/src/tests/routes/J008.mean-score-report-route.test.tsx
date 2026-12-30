/**
 * J008 mean score (features/feature-01-academic-publication.md FR-020-AC-004):
 * the grant-only administrator's sidebar entry, the routed screen
 * `/principal/reports/projections/assessment-mean-scores` and the link on the
 * reports page. The route element, guard, capability projection and pages are
 * the real ones; only the network and the signed-in session are stand-ins.
 */
import type { ReactElement, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router-dom';
import { AxiosError, AxiosHeaders } from 'axios';

const { get, session } = vi.hoisted(() => ({
  get: vi.fn(),
  session: { auth: {} as Record<string, unknown> },
}));

vi.mock('@/lib/api/backend-api-client', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  backendApi: { get, post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => session.auth }));
vi.mock('@/hooks/useEntitlements', () => ({
  useEntitlements: () => ({ hasFeature: async () => true, subscription: null }),
}));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: async () => {} }));

import { useProjectedNavigation } from '@/components/navigation/capability-projection/useProjectedNavigation';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import { grantHomeRoute } from '@/components/navigation/capability-projection/grantRouting';
import PrincipalReports from '@/pages/principal/PrincipalReports';
import { principalRoutes } from '@/routes/principal.routes';

const PATTERN = '/principal/reports/projections/:projection';
const SCREEN = '/principal/reports/projections/assessment-mean-scores';
const VIEW = 'BP-REPORT-VIEW-001';
const SCHOOL = '1a000000-0000-4000-8000-00000000001a';
const PAGE_LOAD = { timeout: 15_000 };
const SLOW = 30_000;

function row(id: string, detail: Record<string, unknown>) {
  return {
    id: `${id}:${SCHOOL}`, source_organization_id: SCHOOL, currency: null, amount: null,
    detail: {
      subject_name: 'Mathematics', published_count: 3, scored_count: 2, not_entered_count: 1,
      max_value: '100', mean_score: '76.25', mean_status: 'CALCULATED',
      mean_rounding: 'HALF_UP_2DP', decision_use: 'NONE', ...detail,
    },
  };
}

const REPORT = {
  projection: 'assessment-mean-scores', version: '1', rule_version: 'assessment-mean-scores-r1',
  consistency: {
    label: 'LIVE', labels: ['LIVE'], complete_exact_cohort: false,
    as_of: '2026-12-23T10:00:00Z', statement: 'Live view - not a frozen cohort',
  },
  cohort: 'Authorized assessment-mean-scores records in 1 school(s)',
  result: {
    shape: 'NETWORK_PAGE',
    rows: [
      row('a1', { assessment_name: 'CAT-1' }),
      row('a2', { assessment_name: 'CAT-2', max_value: null, mean_score: null, mean_status: 'MIXED_MAXIMUM' }),
      row('a3', {
        assessment_name: 'CAT-3', scored_count: 0, not_entered_count: 3,
        mean_score: null, mean_status: 'NO_ENTERED_VALUE',
      }),
    ],
  },
  meta: { consistency: 'LIVE_KEYSET', complete_cohort: false, limit: 25, hasMore: false, nextCursor: null },
};

function serverError() {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError('failed', 'ERR_BAD_RESPONSE', config, {}, {
    status: 500, statusText: 'Error', headers: {}, config, data: {},
  });
}

/** A grant-only principal (no role label); the server admits exactly `operations`. */
function signIn(name: string, operations: string[], reportFailures = 0) {
  let failures = reportFailures;
  session.auth = {
    user: { id: name },
    profile: { id: name, tenant_id: 'tenant-1', full_name: 'Test User' },
    roles: [],
    hasRole: () => false,
    isLoading: false,
    getCurrentOrganizationId: () => 'school-1',
  };
  get.mockImplementation((url: string) => {
    if (url === '/me/capabilities') {
      return Promise.resolve({ data: {
        release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
        items: operations.map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
        meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
      } });
    }
    if (url === '/reports/assessment-mean-scores') {
      if (failures > 0) {
        failures -= 1;
        return Promise.reject(serverError());
      }
      return Promise.resolve({ data: REPORT });
    }
    return Promise.reject(new Error(`unexpected read ${url}`));
  });
}

function withQueries({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {children}
    </QueryClientProvider>
  );
}

function openScreen(path: string = SCREEN) {
  const route = principalRoutes.find((candidate) => candidate.path === PATTERN);
  const element = route?.children?.[0].element as ReactElement;
  const router = createMemoryRouter(
    [{ path: PATTERN, element }, { path: '*', element: <p>another page</p> }],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />, { wrapper: withQueries });
}

async function sidebarEntries() {
  const hook = renderHook(() => useProjectedNavigation(), {
    wrapper: ({ children }) => <MemoryRouter>{withQueries({ children })}</MemoryRouter>,
  });
  await waitFor(() => expect(hook.result.current.projectionUsable).toBe(true), PAGE_LOAD);
  return hook.result.current.navigationItems.map(({ label, href }) => ({ label, href }));
}

const cells = (name: string) =>
  within(screen.getByRole('row', { name: new RegExp(name) })).getAllByRole('cell').map((cell) => cell.textContent);

beforeEach(() => {
  get.mockReset();
  __resetProjectionStoreForTests();
});
afterEach(cleanup);

describe('J008 FR-020-AC-004 school mean score report', () => {
  it('J008 FR-020-AC-004: a failed read is shown as a failure with a retry, then the figures are read', async () => {
    signIn('admin-1', [VIEW], 1);
    openScreen();

    expect(await screen.findByRole('alert', {}, PAGE_LOAD)).toHaveTextContent('The request could not be completed.');
    expect(screen.queryByText('No authorized records match')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByRole('table', { name: 'Mean scores by assessment' }, PAGE_LOAD);

    expect(cells('CAT-1')).toEqual([SCHOOL, 'CAT-1', 'Mathematics', '76.25', '100', '2', '1', '-', '-']);
    expect(cells('CAT-2')[3]).toBe('Not shown: maximum marks differ');
    expect(cells('CAT-3')[3]).toBe('Not shown: no score entered');
    expect(get).toHaveBeenCalledWith('/reports/assessment-mean-scores', { params: { limit: 25 } });
  }, SLOW);

  it('J008 FR-020-AC-004: the sidebar offers the screen only with BP-REPORT-VIEW-001, and without it the page does not open', async () => {
    signIn('admin-1', [VIEW]);
    expect(await sidebarEntries()).toContainEqual({ label: 'Mean Scores', href: SCREEN });

    cleanup();
    __resetProjectionStoreForTests();
    get.mockReset();
    signIn('publisher-1', ['BP-GRADE-PUBLISH-001']);
    expect((await sidebarEntries()).map((entry) => entry.href)).not.toContain(SCREEN);
    openScreen();
    await screen.findByText('another page', {}, PAGE_LOAD);
    expect(get).not.toHaveBeenCalledWith('/reports/assessment-mean-scores', expect.anything());
  }, SLOW);

  it('J008 FR-020: a report-only principal lands on the mean score page, not on a path with no page', () => {
    const projection = { status: 'ready' as const, admitted: new Set([VIEW]), fetchedAtMs: 10_000 };

    expect(grantHomeRoute(projection, undefined, 10_000)).toBe(SCREEN);
  });

  it('J008 FR-020: an address naming no report keeps its own name in the heading', async () => {
    signIn('admin-1', [VIEW]);
    openScreen('/principal/reports/projections/constructor');

    expect(await screen.findByRole('heading', { level: 1 }, PAGE_LOAD)).toHaveTextContent('Report: constructor');
  }, SLOW);

  it('J008 FR-020: the reports page links the mean score report', () => {
    signIn('admin-1', [VIEW]);
    render(<MemoryRouter><PrincipalReports /></MemoryRouter>, { wrapper: withQueries });

    expect(screen.getByRole('link', { name: 'Mean scores' })).toHaveAttribute('href', SCREEN);
  });
});
