/**
 * J051, feature 01 (US-01.8, FR-008, BP-GRADE-APPROVE-001): an independent
 * reviewer approves a grade on the routed assessment page.
 *
 * The route object comes from the real route table, so the real route guard,
 * capability projection and lazy page decide what renders. Only the session,
 * the HTTP boundary and the page chrome are stood in for.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Outlet, RouterProvider, createMemoryRouter } from 'react-router-dom';

const transport = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const session = vi.hoisted(() => ({ userId: '' }));

vi.mock('@/lib/backend-api', () => ({ backendApi: transport }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: transport }));
vi.mock('@/contexts/AuthContext', () => ({
  // A grant-only principal: no role label, so only the capability projection
  // can open the page.
  useAuth: () => ({
    user: { id: session.userId },
    profile: { id: session.userId, tenant_id: 't1' },
    roles: [],
    isLoading: false,
    hasRole: () => false,
    hasAnyRole: () => false,
  }),
}));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: vi.fn(() => true) }) }));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: vi.fn() }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('@/components/layout/RoleBasedLayout', () => ({ RoleBasedLayout: () => <Outlet /> }));
vi.mock('@/components/DashboardLayout', () => ({ DashboardLayout: ({ children }: any) => <div>{children}</div> }));

import { sharedRoutes } from '@/routes/shared.routes';
import { emittable } from '@/tests/support/capability-stand-in';

const APPROVE_OPERATION = 'BP-GRADE-APPROVE-001';
const PREPARER = 'teacher-3';
const DECISION_URL = '/academic-publication/grades/v9/decision';
const QUEUE_URL = '/academic-publication/grades/review-queue';
const WAIT = { timeout: 30_000 };

const submitted = {
  id: 'v9', assessment_id: 'a1', learner_id: 'l9', version: 2, state: 'SUBMITTED', source: 'PORTAL',
  value: '12.0000', value_status: 'ENTERED', max_value: '20.0000', base_version: 1,
  supersedes_version_id: null, correction_of_version_id: null, appeal_id: null,
  reason: null, acted_by: PREPARER, acted_at: '2026-11-01T08:00:00.000Z',
};

/** A server that keeps the decision, so a reload reads what was recorded. */
function serve(admitted: string[]) {
  let version: Record<string, unknown> = submitted;
  const reviews: Record<string, unknown>[] = [];
  transport.get.mockImplementation((url: string) => {
    if (url === '/me/capabilities') {
      return Promise.resolve({ data: {
        release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
        items: [...emittable(admitted)].map((operation_id) => ({ operation_id, release_state: 'ADMITTED' })),
        meta: { has_more: false, complete: true, next_cursor: null },
      } });
    }
    if (url === '/grades/assessments/a1/detail') {
      return Promise.resolve({ data: { id: 'a1', name: 'Mid-term Mathematics', type: 'exam', max_marks: 20, statistics: null } });
    }
    if (url === QUEUE_URL) {
      return Promise.resolve({ data: {
        policy: { id: 'p1', version: 2, moderation_required: false },
        items: [{ learner_name: 'Yaw Darko', actor_is_preparer: session.userId === PREPARER, reviews: [...reviews], version }],
        pagination: 'LIVE_KEYSET',
        next_cursor: null,
      } });
    }
    return Promise.reject(new Error(`unexpected GET ${url}`));
  });
  transport.post.mockImplementation((url: string, body: { reason: string }) => {
    if (url !== DECISION_URL) return Promise.reject(new Error(`unexpected POST ${url}`));
    version = { ...submitted, id: 'v10', version: 3, state: 'APPROVED', base_version: 2, supersedes_version_id: 'v9', acted_by: session.userId };
    reviews.push({
      id: 'r1', kind: 'APPROVAL', outcome: 'APPROVE', reviewer_id: session.userId, reviewer_name: 'Mr Owusu',
      note: body.reason, conflict_declared: false, base_version: 2, result_version_id: 'v10',
      decided_at: '2026-11-03T10:00:00.000Z',
    });
    return Promise.resolve({ data: version });
  });
}

function openRoutedPage() {
  const route = sharedRoutes.find((candidate) => candidate.path === '/grades/assessment/:id');
  if (!route) throw new Error('route /grades/assessment/:id is not in the shared route table');
  const router = createMemoryRouter([route, { path: '*', element: <p>home redirect</p> }], {
    initialEntries: ['/grades/assessment/a1'],
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
}

const queueReads = () => transport.get.mock.calls.filter(([url]) => url === QUEUE_URL).length;

describe('J051 grade approval on the routed assessment page (feature 01, US-01.8)', () => {
  beforeEach(() => {
    transport.get.mockReset();
    transport.post.mockReset();
  });

  it('BP-GRADE-APPROVE-001 FR-008: an independent reviewer approves on /grades/assessment/:id and the approved state shows after reload', async () => {
    const user = userEvent.setup();
    session.userId = 'reviewer-1';
    serve([APPROVE_OPERATION]);
    openRoutedPage();

    const approve = await screen.findByRole('button', { name: /approve/i }, WAIT);
    expect(screen.queryByTestId('approval-blocked-reason')).not.toBeInTheDocument();
    await user.click(screen.getByLabelText(/I have no conflict of interest/i));
    await user.type(screen.getByLabelText(/Reason/i), 'Marks verified against scripts');
    await user.click(approve);

    // The queue is read again after the decision and shows the recorded state.
    expect(await screen.findByTestId('review-row-v10', {}, WAIT)).toBeInTheDocument();
    expect(queueReads()).toBe(2);
    expect(transport.post).toHaveBeenCalledTimes(1);
    const [url, body, config] = transport.post.mock.calls[0];
    expect(url).toBe(DECISION_URL);
    expect(body).toEqual({
      decision: 'APPROVE', reason: 'Marks verified against scripts', conflict_declared: false, intent_id: expect.any(String),
    });
    expect(config).toEqual({ headers: { 'Idempotency-Key': body.intent_id } });

    // A full reload: a new router and an empty query cache.
    cleanup();
    openRoutedPage();
    expect(await screen.findByTestId('review-row-v10', {}, WAIT)).toBeInTheDocument();
    expect(queueReads()).toBe(3);
    expect(screen.getByTestId('grade-state-chip')).toHaveTextContent(/approved/i);
    expect(screen.getByTestId('pending-not-published-chip')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /approve|^reject$/i })).not.toBeInTheDocument();
    expect(transport.post).toHaveBeenCalledTimes(1);
  }, 90_000);

  it('BP-GRADE-APPROVE-001 FR-008: the preparer, even holding the approval operation, cannot approve their own grade on the routed page', async () => {
    session.userId = PREPARER;
    serve([APPROVE_OPERATION, 'BP-GRADE-DRAFT-001']);
    openRoutedPage();

    const approve = await screen.findByRole('button', { name: /approve/i }, WAIT);
    expect(screen.getByTestId('approval-blocked-reason')).toHaveTextContent(/independent authorised approver/i);
    expect(approve).toBeDisabled();
    expect(screen.getByRole('button', { name: /^reject$/i })).toBeDisabled();
    expect(screen.getByLabelText(/Reason/i)).toBeDisabled();
    // A disabled control takes no pointer; a click dispatched at it anyway posts nothing.
    fireEvent.click(approve);
    expect(transport.post).not.toHaveBeenCalled();
    expect(screen.getByTestId('grade-state-chip')).not.toHaveTextContent(/approved/i);
  }, 90_000);

  it('BP-GRADE-APPROVE-001 FR-008: a user without the approval operation is sent away from the routed page and sees no approval control', async () => {
    session.userId = 'drafter-7';
    serve(['BP-GRADE-DRAFT-001']);
    openRoutedPage();

    expect(await screen.findByText('home redirect', {}, WAIT)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /approve|^reject$/i })).not.toBeInTheDocument();
    expect(transport.get.mock.calls.map(([url]) => url)).toEqual(['/me/capabilities']);
    expect(transport.post).not.toHaveBeenCalled();
  }, 90_000);
});
