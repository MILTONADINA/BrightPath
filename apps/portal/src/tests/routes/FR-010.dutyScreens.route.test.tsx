/**
 * Feature 41 FR-010.b: the fee approver's publication screen and the statements
 * screen, reached through the finance route table. Only the network and the
 * signed-in session are stand-ins: the route element, its guard, the capability
 * projection and the lazy page are the real ones, and the projection stand-in
 * admits only ids the server can emit.
 */
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';

const { get, post, session } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  session: { auth: {} as Record<string, unknown> },
}));

vi.mock('@/lib/api/backend-api-client', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  backendApi: { get, post, put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => session.auth }));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: async () => true }) }));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: async () => {} }));

import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import { financeRoutes } from '@/routes/finance.routes';
import { emittable } from '@/tests/support/capability-stand-in';

const PUBLISH_SCREEN = '/finance/collection/fee-publication';
const STATEMENTS_SCREEN = '/finance/statements';
const DRAFTS = '/finance/fee-policy-drafts';
const STUDENTS = '/finance/students/list-for-statements';
const LEARNER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const PAGE_LOAD = { timeout: 15_000 };

const draft = {
  id: 'draft-1',
  tenant_id: 'tenant-1',
  policy_id: 'draft-1',
  status: 'draft',
  revision: 3,
  version_no: null,
  organization_id: 'school-1',
  academic_year_id: 'year-1',
  name: 'Tuition',
  cohort_grade_level_id: null,
  cohort_all_grades: true,
  currency: 'KES',
  due_rule: 'day_of_month',
  due_offset: 10,
  discount_precedence: [],
  fee_structure_ids: ['structure-1'],
  lines: [],
  created_by: 'preparer',
  updated_by: 'preparer',
  published_by: null,
  published_at: null,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
};

/** Sign in with no role label; the server admits exactly `operations`. */
function signIn(operations: string[]) {
  const id = `grant-only-${operations.join('-') || 'none'}`;
  const admitted = [...emittable(operations)];
  expect(admitted).toEqual(operations);
  session.auth = {
    user: { id },
    profile: { id, tenant_id: 'tenant-1', school_id: 'school-1', full_name: 'Test User' },
    roles: [],
    grantSchools: ['school-1'],
    hasRole: () => false,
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
          items: admitted.map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
          meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
        },
      });
    }
    if (url === DRAFTS) {
      return Promise.resolve({ data: { data: [draft], meta: { total: 1, limit: 25, hasMore: false, nextCursor: null } } });
    }
    if (url === STUDENTS) {
      return Promise.resolve({ data: [{ id: LEARNER, first_name: 'Amina', last_name: 'Otieno', admission_number: 'A-1' }] });
    }
    return Promise.reject(new Error(`unexpected read ${url}`));
  });
}

function open(path: string) {
  const route = financeRoutes.find((candidate) => candidate.path === path);
  const element = route?.children?.[0].element as ReactElement;
  const router = createMemoryRouter(
    [
      { path, element },
      { path: '*', element: <p>Redirected away</p> },
    ],
    { initialEntries: [path] },
  );
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

const reads = () => get.mock.calls.map(([url]) => url as string).filter((url) => url !== '/me/capabilities');

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  __resetProjectionStoreForTests();
});
afterEach(cleanup);

describe('BP-UX-WORKFLOW-SURFACE-001 FR-010.b fee publication by the approver', () => {
  it('BP-UX-WORKFLOW-SURFACE-001 FR-010.b: the publisher picks a listed draft and publishes its revision, with no draft or edit control', async () => {
    signIn(['BP-FEE-POLICY-PUBLISH-001']);
    post.mockResolvedValue({ data: { ...draft, status: 'published', version_no: 1 } });
    open(PUBLISH_SCREEN);

    fireEvent.click(await screen.findByRole('button', { name: /Tuition/ }, PAGE_LOAD));
    expect(screen.queryByRole('button', { name: 'New fee draft' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edit draft' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Publish version' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Publish and freeze' }));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0].slice(0, 2)).toEqual([`${DRAFTS}/draft-1/publish`, { expected_revision: 3 }]);
  }, 30_000);

  it('BP-UX-WORKFLOW-SURFACE-001 FR-010.b: a person who may only draft is refused the publication screen', async () => {
    signIn(['BP-FEE-POLICY-DRAFT-001']);
    open(PUBLISH_SCREEN);

    expect(await screen.findByText('Redirected away', {}, PAGE_LOAD)).toBeInTheDocument();
    expect(reads()).toEqual([]);
  }, 30_000);
});

describe('BP-UX-WORKFLOW-SURFACE-001 FR-010.b statements by grant', () => {
  it('BP-UX-WORKFLOW-SURFACE-001 FR-010.b: a statement viewer reads the student list and nothing else until a student is chosen', async () => {
    signIn(['BP-STATEMENT-VIEW-001']);
    open(STATEMENTS_SCREEN);

    expect(await screen.findByRole('heading', { name: 'Account statements', level: 1 }, PAGE_LOAD)).toBeInTheDocument();
    await waitFor(() => expect(reads()).toEqual([STUDENTS]));
  }, 30_000);

  it('BP-UX-WORKFLOW-SURFACE-001 FR-010.b: without the statement duty the screen is refused and nothing is read', async () => {
    signIn(['BP-FIN-VIEW-001']);
    open(STATEMENTS_SCREEN);

    expect(await screen.findByText('Redirected away', {}, PAGE_LOAD)).toBeInTheDocument();
    expect(reads()).toEqual([]);
  }, 30_000);
});
