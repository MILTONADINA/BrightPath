/**
 * FR-019-AC-004 / AC-005 — the grade list is reached through the routed screen
 * `/grades/manager` (features/feature-01-academic-publication.md). Only the
 * network and the signed-in session are stand-ins: the route element, its
 * guard, the capability projection and the lazy page are the real ones.
 */
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';

const { get, session } = vi.hoisted(() => ({
  get: vi.fn(),
  session: { auth: {} as Record<string, unknown> },
}));

vi.mock('@/lib/api/backend-api-client', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  backendApi: { get, post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => session.auth }));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: async () => true }) }));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: async () => {} }));

import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import { sharedRoutes } from '@/routes/shared.routes';

const PUBLISHED = '/academic-publication/grades/published';
const MIDTERM = '11111111-1111-4111-8111-111111111111';
const LEARNER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const PUBLISH_DUTY = 'BP-GRADE-PUBLISH-001';

/** Sign in with these legacy roles; the server admits exactly `operations`. */
function signIn(roles: string[], operations: string[]) {
  const id = `user-${roles.join('-') || 'grant-only'}-${operations.length}`;
  session.auth = {
    user: { id },
    profile: { id, tenant_id: 'tenant-1', full_name: 'Test User' },
    roles: roles.map((role) => ({ role })),
    hasRole: (role: string) => roles.includes(role),
    isLoading: false,
    getCurrentOrganizationId: () => 'school-1',
  };
  get.mockImplementation((url: string) => {
    if (url === '/me/capabilities') {
      return Promise.resolve({
        data: {
          release_state: 'ADMITTED',
          reason_code: 'admitted',
          surface: 'portal',
          items: operations.map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
          meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
        },
      });
    }
    if (url === '/assessments') {
      return Promise.resolve({ data: [{ id: MIDTERM, name: 'Midterm', type: 'exam', max_marks: 100, status: 'published' }] });
    }
    if (url === PUBLISHED) {
      return Promise.resolve({
        data: {
          items: [{
            learner_id: LEARNER, assessment_id: MIDTERM, grade_version_id: 'version-1', version: 2,
            value: '70', value_status: 'ENTERED', max_value: '100', projection_version: 1,
          }],
          pagination: 'LIVE_KEYSET',
          next_cursor: null,
        },
      });
    }
    if (url === '/grading/scale/effective') return Promise.resolve({ data: [] });
    return Promise.reject(new Error(`unexpected read ${url}`));
  });
}

function open() {
  const route = sharedRoutes.find((candidate) => candidate.path === '/grades/manager');
  const element = route?.children?.[0].element as ReactElement;
  const router = createMemoryRouter(
    [
      { path: '/grades/manager', element },
      { path: '*', element: <p>Redirected away</p> },
    ],
    { initialEntries: ['/grades/manager'] },
  );
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

const publishedCalls = () => get.mock.calls.filter(([url]) => url === PUBLISHED);
const gradeListTab = () => screen.queryByRole('tab', { name: 'Published grades' });
const PAGE_LOAD = { timeout: 15_000 };

beforeEach(() => {
  get.mockReset();
  __resetProjectionStoreForTests();
});
afterEach(cleanup);

describe('BP-GRADE-PUBLISH-001 FR-019 grade list on its routed screen', () => {
  it('BP-GRADE-PUBLISH-001 FR-019 FR-019-AC-004: a grant holder with no role reaches the list and sees the published rows', async () => {
    signIn([], [PUBLISH_DUTY]);
    open();

    fireEvent.click(await screen.findByRole('tab', { name: 'Published grades' }, PAGE_LOAD));
    fireEvent.mouseDown(await screen.findByRole('combobox', { name: /Assessment/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'Midterm' }));

    expect(await screen.findByRole('table', { name: 'Grades list' })).toBeInTheDocument();
    expect(screen.getByText('70 / 100')).toBeInTheDocument();
    expect(publishedCalls()).toEqual([[PUBLISHED, { params: { assessment_id: MIDTERM, limit: 50 } }]]);
    expect(get.mock.calls.map(([url]) => url)).not.toContain('/grades/list');
  }, 30_000);

  it('BP-GRADE-PUBLISH-001 FR-019 FR-019-AC-004: an assessment defined through the grant route is chosen and shows its published grades', async () => {
    signIn([], [PUBLISH_DUTY]);
    const answer = get.getMockImplementation()!;
    const defined = '22222222-2222-4222-8222-222222222222';
    // The list rows as the server now returns them for a definition.
    get.mockImplementation((url: string, config?: unknown) => {
      if (url === '/assessments') {
        return Promise.resolve({ data: [{ id: defined, name: 'Defined midterm', type: 'definition', status: 'defined', max_marks: '20' }] });
      }
      if (url === PUBLISHED) {
        return Promise.resolve({ data: {
          items: [{
            learner_id: LEARNER, assessment_id: defined, grade_version_id: 'version-9', version: 3,
            value: '15', value_status: 'ENTERED', max_value: '20', projection_version: 1,
          }],
          pagination: 'LIVE_KEYSET', next_cursor: null,
        } });
      }
      return answer(url, config);
    });
    open();

    fireEvent.click(await screen.findByRole('tab', { name: 'Published grades' }, PAGE_LOAD));
    fireEvent.mouseDown(await screen.findByRole('combobox', { name: /Assessment/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'Defined midterm' }));

    expect(await screen.findByText('15 / 20')).toBeInTheDocument();
    expect(publishedCalls()).toEqual([[PUBLISHED, { params: { assessment_id: defined, limit: 50 } }]]);
  }, 30_000);

  it('BP-GRADE-PUBLISH-001 FR-019 FR-019-AC-005: without the operation a user no role table admits is refused the screen', async () => {
    signIn([], []);
    open();

    expect(await screen.findByText('Redirected away', {}, PAGE_LOAD)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Grades Manager' })).toBeNull();
    expect(publishedCalls()).toHaveLength(0);
  }, 30_000);

  it('BP-GRADE-PUBLISH-001 FR-019 FR-019-AC-005: a role that opens the screen without the operation is offered no grade list', async () => {
    signIn(['admin'], []);
    open();

    expect(await screen.findByRole('tab', { name: 'Assessments' }, PAGE_LOAD)).toBeInTheDocument();
    expect(gradeListTab()).toBeNull();
    expect(publishedCalls()).toHaveLength(0);
  }, 30_000);

  it('BP-GRADE-PUBLISH-001 FR-019 FR-019-AC-005: once the projection has answered with another duty only, there is no grade list tab', async () => {
    signIn(['admin'], ['BP-GRADE-APPROVE-001']);
    open();

    expect(await screen.findByRole('tab', { name: 'Assessments' }, PAGE_LOAD)).toBeInTheDocument();
    await waitFor(() => expect(get).toHaveBeenCalledWith('/me/capabilities', expect.anything()));
    await act(async () => { await Promise.allSettled(get.mock.results.map((result) => result.value)); });

    expect(gradeListTab()).toBeNull();
    expect(publishedCalls()).toHaveLength(0);
  }, 30_000);
});
