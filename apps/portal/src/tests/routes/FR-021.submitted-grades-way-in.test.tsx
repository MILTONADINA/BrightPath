/**
 * FR-021-AC-001 to AC-003 (features/feature-01-academic-publication.md, J051):
 * the approver's way in to submitted grade versions. The sidebar, the route
 * element, its guard, the capability projection and the lazy page are the real
 * ones; only the signed-in session and the network are stand-ins.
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
vi.mock('@/hooks/useOnboardingStatus', () => ({
  useOnboardingStatus: () => ({ isLoading: false, error: null, refetch: vi.fn(), shouldRedirect: false, redirectPath: null }),
}));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: async () => false }) }));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: async () => {} }));

import { AppSidebar } from '@/components/layout/AppSidebar';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import { sharedRoutes } from '@/routes/shared.routes';
import { emittable } from '@/tests/support/capability-stand-in';

const APPROVE = 'BP-GRADE-APPROVE-001';
const DEFINE = 'BP-ASSESSMENT-DEFINE-001';
// The school administrator's grant carries publish with approve; publish admits the screen.
const PUBLISH = 'BP-GRADE-PUBLISH-001';
const PERIOD = '11111111-1111-4111-8111-111111111111';
const DEFINITION = '22222222-2222-4222-8222-222222222222';
const QUEUE = '/academic-publication/grades/review-queue';
const WAIT = { timeout: 30_000 };

const submitted = {
  id: 'v9', assessment_id: DEFINITION, learner_id: 'l9', version: 2, state: 'SUBMITTED', source: 'PORTAL',
  value: '12.0000', value_status: 'ENTERED', max_value: '20.0000', base_version: 1,
  supersedes_version_id: null, correction_of_version_id: null, appeal_id: null,
  reason: null, acted_by: 'teacher-3', acted_at: '2026-11-01T08:00:00.000Z',
};

/** The queue's signed policy; FR-025 turns the moderation stage on. */
let moderationRequired = false;

function signIn(operations: string[], failing: string[] = []) {
  const id = `approver-${operations.length}-${failing.length}`;
  session.auth = {
    user: { id },
    profile: { id, tenant_id: 'tenant-1', school_id: null },
    roles: [],
    grantSchools: ['school-1'],
    isLoading: false,
    hasRole: () => false,
    hasAnyRole: () => false,
    getCurrentOrganizationId: () => 'school-1',
  };
  get.mockImplementation((url: string) => {
    if (url === '/me/capabilities') {
      return Promise.resolve({ data: {
        release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
        items: [...emittable(operations)].map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
        meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
      } });
    }
    if (failing.includes(url)) return Promise.reject(new Error('down'));
    if (url === '/academic/assessment-assignments/school') {
      return Promise.resolve({ data: { items: [{
        assignment_id: 'as1', subject_id: 's1', subject_name: 'Mathematics', cohort_id: 'c1', cohort_name: 'Form 1',
        periods: [{ id: PERIOD, name: 'Term 1' }],
      }], has_more: false, next_cursor: null } });
    }
    if (url === '/academic/assessments') {
      return Promise.resolve({ data: { items: [
        { definition_id: DEFINITION, subject_id: 's1', cohort_id: 'c1', component_key: 'midterm' },
      ], has_more: false, next_cursor: null } });
    }
    if (url === '/assessments') return Promise.resolve({ data: [] });
    if (url === QUEUE) {
      return Promise.resolve({ data: {
        policy: { id: 'p1', version: 2, moderation_required: moderationRequired },
        items: [{ learner_name: 'Yaw Darko', actor_is_preparer: false, reviews: [], version: submitted }],
        pagination: 'LIVE_KEYSET', next_cursor: null,
      } });
    }
    return Promise.reject(new Error(`unexpected read ${url}`));
  });
}

function open(at: '/start' | '/grades/manager') {
  const route = sharedRoutes.find((candidate) => candidate.path === '/grades/manager');
  const router = createMemoryRouter(
    [
      { path: '/start', element: <AppSidebar /> },
      { path: '/grades/manager', element: route?.children?.[0].element as ReactElement },
      { path: '*', element: <p>Redirected away</p> },
    ],
    { initialEntries: [at] },
  );
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

const linked = () => screen.queryAllByRole('link').map((anchor) => anchor.getAttribute('href'));
const section = () => screen.queryByRole('tab', { name: 'Submitted grades' });
const reads = () => get.mock.calls.map(([url]) => url as string);

async function choose(label: RegExp, option: string | RegExp) {
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: label }, WAIT));
  fireEvent.click(await screen.findByRole('option', { name: option }, WAIT));
}

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  __resetProjectionStoreForTests();
  moderationRequired = false;
});
afterEach(cleanup);

describe('BP-GRADE-APPROVE-001 FR-021 the way in to submitted grade versions', () => {
  it('BP-GRADE-APPROVE-001 FR-021 FR-021-AC-001: a grant holder with no role follows the menu to a submitted grade and approves it', async () => {
    const user = userEvent.setup();
    signIn([PUBLISH, APPROVE, DEFINE]);
    post.mockResolvedValue({ data: { ...submitted, id: 'v10', version: 3, state: 'APPROVED' } });
    open('/start');

    await waitFor(() => expect(linked()).toContain('/grades/manager'), WAIT);
    await user.click(screen.getAllByRole('link').find((a) => a.getAttribute('href') === '/grades/manager') as HTMLElement);

    await user.click(await screen.findByRole('tab', { name: 'Submitted grades' }, WAIT));
    await choose(/Academic period/, 'Term 1');
    await choose(/^Assessment/, /Mathematics - Form 1: midterm/);

    expect(await screen.findByTestId('review-row-v9', {}, WAIT)).toHaveTextContent('Yaw Darko');
    expect(get.mock.calls.filter(([url]) => url === QUEUE)[0][1]).toMatchObject({ params: { assessment_id: DEFINITION } });
    await user.click(screen.getByLabelText(/I have no conflict of interest/i));
    await user.type(screen.getByLabelText(/Reason/i), 'Checked');
    await user.click(screen.getByRole('button', { name: /approve/i }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][0]).toBe('/academic-publication/grades/v9/decision');
  }, 90_000);

  it('BP-GRADE-APPROVE-001 FR-021 FR-021-AC-002: without the approval operation there is no section and no review read', async () => {
    signIn([PUBLISH, DEFINE]);
    open('/grades/manager');

    expect(await screen.findByRole('tab', { name: 'Published grades' }, WAIT)).toBeInTheDocument();
    expect(section()).toBeNull();
    expect(reads()).not.toContain(QUEUE);
  }, 60_000);

  it('BP-GRADE-APPROVE-001 FR-021 FR-021-AC-002: with no operation there is no entry and the screen is refused', async () => {
    signIn([]);
    open('/start');
    await waitFor(() => expect(reads()).toContain('/me/capabilities'), WAIT);
    expect(linked()).not.toContain('/grades/manager');
    cleanup();

    open('/grades/manager');
    expect(await screen.findByText('Redirected away', {}, WAIT)).toBeInTheDocument();
    expect(reads()).not.toContain(QUEUE);
  }, 60_000);

  it.each(['/academic/assessment-assignments/school', '/academic/assessments', '/assessments'])(
    'BP-GRADE-APPROVE-001 FR-021 FR-021-AC-003: a failed read of %s is shown as a failure with a retry',
    async (failing) => {
      signIn([PUBLISH, APPROVE, DEFINE], [failing]);
      open('/grades/manager');
      fireEvent.click(await screen.findByRole('tab', { name: 'Submitted grades' }, WAIT));
      if (failing === '/academic/assessments') await choose(/Academic period/, 'Term 1');

      const alert = await screen.findByRole('alert', {}, WAIT);
      expect(alert).toHaveTextContent('Could not load. Try again.');
      const before = reads().filter((url) => url === failing).length;
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
      await waitFor(() => expect(reads().filter((url) => url === failing).length).toBeGreaterThan(before));
      expect(screen.queryByText(/No assessments/)).toBeNull();
    },
    60_000,
  );

  it('BP-BLUEPRINT-0004-R02 FR-025 FR-025-AC-001: a policy with a moderation stage offers no moderation action and says so', async () => {
    moderationRequired = true;
    signIn([PUBLISH, APPROVE, DEFINE]);
    open('/grades/manager');
    fireEvent.click(await screen.findByRole('tab', { name: 'Submitted grades' }, WAIT));
    await choose(/Academic period/, 'Term 1');
    await choose(/^Assessment/, /Mathematics - Form 1: midterm/);

    expect(await screen.findByText("Moderation is not available in your school's release.", {}, WAIT)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /record moderation outcome/i })).toBeNull();
    expect(post).not.toHaveBeenCalled();
  }, 60_000);
});
