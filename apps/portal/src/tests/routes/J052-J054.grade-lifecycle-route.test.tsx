/**
 * J052, J053, J054 — publish, correct and withdraw a grade through the routed
 * screen `/grades/manager` (features/feature-01-academic-publication.md). The
 * route element, guard, capability projection, page, workspace and dialogs are
 * the real ones; only the network and the signed-in session are stand-ins.
 *
 * FR-020-AC-004: the page offers Publish, Correct and Withdraw only while the
 * projection admits that operation. The server still decides: a grant revoked
 * after the projection was read is refused with 403, and the page says so.
 *
 * The reads follow the backend's duty map (role-grant-module-adapters.ts):
 * the published list needs publish; history needs approve, correct or
 * withdraw. Publish alone does not read history.
 */
import type { ReactElement, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { AxiosError, AxiosHeaders } from 'axios';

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
// The layout's sidebar is real; its unrelated header, banners and bars are not.
vi.mock('@/components/layout/AppHeader', () => ({ AppHeader: () => null }));
vi.mock('@/components/pwa/PWAInstallPrompt', () => ({ PWAInstallPrompt: () => null }));
vi.mock('@/components/mobile/BottomNav', () => ({ BottomNav: () => null }));
vi.mock('@/components/common/HelpReportFAB', () => ({ HelpReportFAB: () => null }));
vi.mock('@/components/tenancy-lifecycle/TenantRestrictedBanner', () => ({ TenantRestrictedBanner: () => null }));
vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import { sharedRoutes } from '@/routes/shared.routes';
import { RoleBasedLayout } from '@/components/layout/RoleBasedLayout';
import { emittable } from '@/tests/support/capability-stand-in';

const BASE = '/academic-publication/grades';
const ASSESSMENT = '11111111-1111-4111-8111-111111111111';
const LEARNER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const VERSION_2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const VERSION_3 = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const APPROVE = 'BP-GRADE-APPROVE-001';
const PUBLISH = 'BP-GRADE-PUBLISH-001';
const LEARNERS = 'BP-LEARNER-ONBOARD-BATCH-001';
const CORRECT = 'BP-GRADE-CORRECT-001';
const WITHDRAW = 'BP-GRADE-WITHDRAW-001';
const HISTORY_DUTIES = [APPROVE, CORRECT, WITHDRAW];
const PAGE_LOAD = { timeout: 15_000 };
const SLOW = 30_000;

type State = 'APPROVED' | 'PUBLISHED' | 'SUBMITTED' | 'WITHDRAWN';

function version(id: string, number: number, state: State, value = '70', reason: string | null = null) {
  return {
    id, assessment_id: ASSESSMENT, learner_id: LEARNER, version: number, state,
    source: 'PORTAL', value, value_status: 'ENTERED', max_value: '100', base_version: null,
    supersedes_version_id: null, correction_of_version_id: null, appeal_id: null, reason,
    acted_by: 'staff-1', acted_at: '2026-12-20T09:00:00.000Z',
  };
}

/** Newest first, as the history read returns them. */
let versions: Array<ReturnType<typeof version>> = [];

function publishedRows() {
  const current = versions.find((v) => v.state === 'PUBLISHED' || v.state === 'WITHDRAWN');
  if (current?.state !== 'PUBLISHED') return [];
  return [{
    learner_id: LEARNER, assessment_id: ASSESSMENT, grade_version_id: current.id, version: current.version,
    value: current.value, value_status: 'ENTERED', max_value: '100', projection_version: current.version,
  }];
}

/** The latest version, only while it is approved (FR-020). */
function awaitingRows() {
  const latest = versions[0];
  if (latest?.state !== 'APPROVED') return [];
  return [{
    id: latest.id, assessment_id: ASSESSMENT, learner_id: LEARNER, version: latest.version,
    state: 'APPROVED', value: latest.value, value_status: 'ENTERED', max_value: '100',
  }];
}

function refused() {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError('refused', 'ERR_BAD_REQUEST', config, {}, {
    status: 403, statusText: 'Forbidden', headers: {}, config,
    data: { error: { code: 'ACADEMIC.CAPABILITY.NOT_GRANTED', message: 'refused' } },
  });
}

/** Sign in; the projection admits `operations`, the server holds `held`. */
function signIn(name: string, roles: string[], operations: string[], held = operations) {
  session.auth = {
    user: { id: name },
    profile: { id: name, tenant_id: 'tenant-1', full_name: 'Test User' },
    roles: roles.map((role) => ({ role })),
    hasRole: (role: string) => roles.includes(role),
    isLoading: false,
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
    if (url === '/assessments') {
      return Promise.resolve({ data: [{ id: ASSESSMENT, name: 'Midterm', type: 'exam', max_marks: 100, status: 'published' }] });
    }
    if (url === `/grades/assessments/${ASSESSMENT}/detail`) {
      if (![APPROVE, PUBLISH, CORRECT, WITHDRAW].some((duty) => held.includes(duty))) return Promise.reject(refused());
      return Promise.resolve({ data: {
        // The shape the server returns for a definition: no statistics.
        id: ASSESSMENT, name: 'Midterm', type: 'definition', status: 'defined', max_marks: '100',
        class_name: 'Form 2', subject_name: 'Mathematics', term_name: 'Term 1',
      } });
    }
    if (url === `${BASE}/review-queue`) {
      if (!held.includes(APPROVE)) return Promise.reject(refused());
      return Promise.resolve({ data: {
        policy: { id: 'policy-1', version: 1, moderation_required: false },
        items: [{ learner_name: 'Esi Asante', actor_is_preparer: false, reviews: [], version: versions[0] }],
        pagination: 'LIVE_KEYSET', next_cursor: null,
      } });
    }
    // The student list admits the learner grant or a staff role label.
    if (url === '/students') {
      if (!held.includes(LEARNERS) && !roles.includes('admin')) return Promise.reject(refused());
      return Promise.resolve({
        data: [{ id: LEARNER, first_name: 'Esi', last_name: 'Asante', admission_number: 'A-1' }],
        meta: { total: 1, page: 1, limit: 20, hasMore: false },
      });
    }
    if (url === `${BASE}/awaiting-publication`) {
      if (!held.includes(PUBLISH)) return Promise.reject(refused());
      return Promise.resolve({ data: { items: awaitingRows(), pagination: 'LIVE_KEYSET', next_cursor: null } });
    }
    if (url === `${BASE}/published`) {
      if (!held.includes(PUBLISH)) return Promise.reject(refused());
      return Promise.resolve({ data: { items: publishedRows(), pagination: 'LIVE_KEYSET', next_cursor: null } });
    }
    if (url === `${BASE}/history/${LEARNER}`) {
      if (!HISTORY_DUTIES.some((duty) => held.includes(duty))) return Promise.reject(refused());
      return Promise.resolve({ data: { items: [...versions], pagination: 'LIVE_KEYSET', next_before_version: null } });
    }
    return Promise.reject(new Error(`unexpected read ${url}`));
  });
  post.mockImplementation((url: string, body: Record<string, string>) => {
    const acts = [
      { path: `${BASE}/${VERSION_2}/decision`, duty: APPROVE, next: () => version(VERSION_3, 3, 'APPROVED') },
      { path: `${BASE}/${VERSION_2}/publication`, duty: PUBLISH, next: () => version(VERSION_3, 3, 'PUBLISHED') },
      { path: `${BASE}/${VERSION_2}/corrections`, duty: CORRECT, next: () => version(VERSION_3, 3, 'SUBMITTED', body.value, body.reason) },
      { path: `${BASE}/${VERSION_2}/withdrawal`, duty: WITHDRAW, next: () => version(VERSION_3, 3, 'WITHDRAWN', '70', body.reason) },
    ];
    const found = acts.find((candidate) => candidate.path === url);
    if (!found) return Promise.reject(new Error(`unexpected write ${url}`));
    if (!held.includes(found.duty)) return Promise.reject(refused());
    const appended = found.next();
    versions = [appended, ...versions];
    return Promise.resolve({ data: appended });
  });
}

/** Open the routed screen and its publication workspace for the assessment. */
async function openWorkspace() {
  const route = sharedRoutes.find((candidate) => candidate.path === '/grades/manager');
  const element = route?.children?.[0].element as ReactElement;
  const router = createMemoryRouter([{ path: '/grades/manager', element }], {
    initialEntries: ['/grades/manager'],
  });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Manage publication for Midterm' }, PAGE_LOAD));
  return screen.findByTestId('grade-lifecycle-workspace');
}

/**
 * Start on another page inside the real layout and reach Grades Manager by
 * the sidebar entry, as a person would. No address is typed after this.
 */
async function openFromSidebar() {
  const manager = sharedRoutes.find((candidate) => candidate.path === '/grades/manager');
  const approval = sharedRoutes.find((candidate) => candidate.path === '/grades/assessment/:id');
  const router = createMemoryRouter(
    [
      { path: '/notifications', element: <RoleBasedLayout />, children: [{ index: true, element: <p>Start</p> }] },
      manager!,
      approval!,
    ],
    { initialEntries: ['/notifications'] },
  );
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole('link', { name: 'Grades' }, PAGE_LOAD));
  await screen.findByRole('button', { name: 'Manage publication for Midterm' }, PAGE_LOAD);
}

/** From the Published tab, open the learner's history. */
async function openHistoryFromPublished() {
  fireEvent.click(await screen.findByRole('button', { name: 'History & actions' }));
  return screen.findByTestId('grade-history-panel');
}

/** Choose the learner from the school's list; nothing is typed as an id. */
async function openHistoryByLearner() {
  fireEvent.click(await screen.findByRole('tab', { name: 'History' }));
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: 'Find a learner' }));
  fireEvent.click(await screen.findByRole('option', { name: 'Esi Asante (A-1)' }));
  return screen.findByTestId('grade-history-panel');
}

function fill(dialog: HTMLElement, label: string, value: string) {
  fireEvent.change(within(dialog).getByRole('textbox', { name: new RegExp(`^${label}`) }), { target: { value } });
}

/** Exactly one write, to this path, with one intent id on body and header. */
function expectOneWrite(path: string, payload: Record<string, string>) {
  expect(post).toHaveBeenCalledTimes(1);
  const [url, body, config] = post.mock.calls[0];
  expect(url).toBe(path);
  expect(body).toEqual({ intent_id: expect.stringMatching(/^[0-9a-f-]{36}$/), ...payload });
  expect(config).toEqual({ headers: { 'Idempotency-Key': body.intent_id } });
}

/** Let the capability projection answer before asserting what is absent. */
async function projectionAnswered() {
  await waitFor(() => expect(get).toHaveBeenCalledWith('/me/capabilities', expect.anything()));
  await act(async () => { await Promise.allSettled(get.mock.results.map((result) => result.value)); });
}

/** What the page shows when the server refuses the act. */
async function expectRefusalShown(dialog: HTMLElement) {
  const alert = await within(dialog).findByTestId('lifecycle-error-not-granted');
  expect(alert).toHaveTextContent('Not permitted');
  expect(alert).toHaveTextContent('Your role has not been granted this operation. (ACADEMIC.CAPABILITY.NOT_GRANTED)');
}

/** The newest history line, which carries the current state. */
const historyLine = (number: number) => screen.findByTestId(`history-version-${number}`);

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  __resetProjectionStoreForTests();
});
afterEach(cleanup);

describe('J052 BP-GRADE-PUBLISH-001 feature 01: publish through /grades/manager', () => {
  async function publish() {
    await openWorkspace();
    const panel = await openHistoryByLearner();
    fireEvent.click(within(panel).getByRole('button', { name: 'Publish' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Publish to authorized staff' }));
  }

  beforeEach(() => {
    versions = [version(VERSION_2, 2, 'APPROVED')];
  });

  it('J052 BP-GRADE-PUBLISH-001 feature 01: an admitted user publishes the approved version and sees it published', async () => {
    signIn('administrator', [], [PUBLISH, CORRECT, WITHDRAW, LEARNERS]);
    await publish();

    expect(within(await historyLine(3)).getByText('Published')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('button', { name: 'Withdraw' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();
    expectOneWrite(`${BASE}/${VERSION_2}/publication`, { audience: 'AUTHORIZED_STAFF' });

    fireEvent.click(screen.getByRole('tab', { name: 'Published' }));
    expect(await screen.findByTestId(`published-row-${LEARNER}`)).toHaveTextContent('70 / 100');
  }, SLOW);

  it('J052 BP-GRADE-PUBLISH-001 FR-020: a user without the publish operation is offered no Publish button', async () => {
    signIn('admin-without-publish', ['admin'], [WITHDRAW]);
    await openWorkspace();
    const panel = await openHistoryByLearner();
    await projectionAnswered();

    expect(within(panel).queryByRole('button', { name: 'Publish' })).toBeNull();
    expect(post).not.toHaveBeenCalled();
  }, SLOW);

  it('J052 BP-GRADE-PUBLISH-001 feature 01: a publish grant revoked after sign-in is refused and nothing is published', async () => {
    signIn('revoked-publisher', ['admin'], [PUBLISH, WITHDRAW], [WITHDRAW]);
    await publish();

    await expectRefusalShown(await screen.findByRole('dialog'));
    expect(versions.map((v) => v.state)).toEqual(['APPROVED']);
    expect(screen.queryByTestId('history-version-3')).toBeNull();
    expect(post).toHaveBeenCalledTimes(1);
  }, SLOW);

  it('J052 BP-GRADE-PUBLISH-001 FR-020: a publisher publishes a first version from the list without typing a learner id', async () => {
    signIn('publisher-only', [], [PUBLISH]);
    await openFromSidebar();
    fireEvent.click(screen.getByRole('button', { name: 'Manage publication for Midterm' }));
    fireEvent.click(await screen.findByRole('tab', { name: 'Awaiting publication' }));

    const row = await screen.findByTestId(`awaiting-row-${LEARNER}`);
    expect(row).toHaveTextContent('70 / 100');
    fireEvent.click(within(row).getByRole('button', { name: 'Publish' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Publish to authorized staff' }));

    expect(await screen.findByText('No approved grade on this assessment is waiting for publication.')).toBeInTheDocument();
    expectOneWrite(`${BASE}/${VERSION_2}/publication`, { audience: 'AUTHORIZED_STAFF' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(screen.getByRole('tab', { name: 'Published' }));
    expect(await screen.findByTestId(`published-row-${LEARNER}`)).toHaveTextContent('70 / 100');
    expect(get.mock.calls.map(([url]) => url)).not.toContain(`${BASE}/history/${LEARNER}`);
  }, SLOW);

  it('J052 BP-GRADE-PUBLISH-001 FR-020: without the publish operation there is no awaiting-publication list', async () => {
    signIn('admin-without-publish', ['admin'], [WITHDRAW]);
    await openWorkspace();
    await projectionAnswered();

    expect(screen.getByRole('tab', { name: 'History' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Awaiting publication' })).toBeNull();
    expect(get.mock.calls.map(([url]) => url)).not.toContain(`${BASE}/awaiting-publication`);
  }, SLOW);
});

describe('J053 BP-GRADE-CORRECT-001 feature 01: correct through /grades/manager', () => {
  it('BP-GRADE-CORRECT-001 FR-021: a grant-only administrator opens a history by choosing the learner', async () => {
    versions = [version(VERSION_2, 2, 'PUBLISHED')];
    signIn('administrator', [], [PUBLISH, CORRECT, WITHDRAW, LEARNERS]);
    await openWorkspace();
    const panel = await openHistoryByLearner();

    expect(within(panel).getByRole('button', { name: 'Correct' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Learner id' })).toBeNull();
  }, SLOW);

  async function correct() {
    await openWorkspace();
    const panel = await openHistoryFromPublished();
    fireEvent.click(within(panel).getByRole('button', { name: 'Correct' }));
    const dialog = await screen.findByRole('dialog');
    fill(dialog, 'Corrected value', '75');
    fill(dialog, 'Reason for correction', 'Marking error');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Append correction' }));
    return dialog;
  }

  beforeEach(() => {
    versions = [version(VERSION_2, 2, 'PUBLISHED')];
  });

  it('J053 BP-GRADE-CORRECT-001 feature 01: an admitted user appends a correction and sees it beside the prior value', async () => {
    signIn('administrator', [], [PUBLISH, CORRECT, WITHDRAW]);
    const dialog = await correct();

    expect(await within(dialog).findByTestId('correction-appended')).toHaveTextContent('version 3 (submitted)');
    expectOneWrite(`${BASE}/${VERSION_2}/corrections`, { value: '75', reason: 'Marking error' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    const appended = await historyLine(3);
    expect(appended).toHaveTextContent('75 / 100');
    expect(appended).toHaveTextContent('Reason: Marking error');
    expect(within(appended).getByText('Submitted')).toBeInTheDocument();
    expect(screen.getByTestId('history-version-2')).toHaveTextContent('70 / 100');
  }, SLOW);

  it('J053 BP-GRADE-CORRECT-001 FR-020: a user without the correct operation is offered no Correct button', async () => {
    signIn('without-correct', [], [PUBLISH, WITHDRAW]);
    await openWorkspace();
    const panel = await openHistoryFromPublished();

    expect(await within(panel).findByRole('button', { name: 'Withdraw' })).toBeInTheDocument();
    expect(within(panel).queryByRole('button', { name: 'Correct' })).toBeNull();
    expect(post).not.toHaveBeenCalled();
  }, SLOW);

  it('J053 BP-GRADE-CORRECT-001 feature 01: a correct grant revoked after sign-in is refused and the grade is unchanged', async () => {
    signIn('revoked-corrector', [], [PUBLISH, CORRECT, WITHDRAW], [PUBLISH, WITHDRAW]);
    const dialog = await correct();

    await expectRefusalShown(dialog);
    expect(within(dialog).queryByTestId('correction-appended')).toBeNull();
    expect(versions.map((v) => [v.version, v.value])).toEqual([[2, '70']]);
    expect(post).toHaveBeenCalledTimes(1);
  }, SLOW);
});

describe('J054 BP-GRADE-WITHDRAW-001 feature 01: withdraw through /grades/manager', () => {
  async function withdraw() {
    await openWorkspace();
    const panel = await openHistoryFromPublished();
    fireEvent.click(within(panel).getByRole('button', { name: 'Withdraw' }));
    const dialog = await screen.findByRole('dialog');
    fill(dialog, 'Reason for withdrawal', 'Wrong cohort');
    fill(dialog, 'Withdrawal notice', 'Grade withdrawn for review');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Withdraw grade' }));
    return dialog;
  }

  beforeEach(() => {
    versions = [version(VERSION_2, 2, 'PUBLISHED')];
  });

  it('J054 BP-GRADE-WITHDRAW-001 feature 01: an admitted user withdraws the grade and sees it leave the published list', async () => {
    signIn('administrator', [], [PUBLISH, CORRECT, WITHDRAW]);
    const dialog = await withdraw();

    expect(await within(dialog).findByTestId('withdrawn-state')).toHaveTextContent('Withdrawn');
    expectOneWrite(`${BASE}/${VERSION_2}/withdrawal`, { reason: 'Wrong cohort', notice: 'Grade withdrawn for review' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    expect(within(await historyLine(3)).getByText('Withdrawn')).toBeInTheDocument();
    expect(screen.getByTestId('history-version-2')).toHaveTextContent('70 / 100');
    fireEvent.click(screen.getByRole('tab', { name: 'Published' }));
    expect(await screen.findByText('No grade on this assessment is currently published.')).toBeInTheDocument();
  }, SLOW);

  it('J054 BP-GRADE-WITHDRAW-001 FR-020: a user without the withdraw operation is offered no Withdraw button', async () => {
    signIn('without-withdraw', [], [PUBLISH, CORRECT]);
    await openWorkspace();
    const panel = await openHistoryFromPublished();

    expect(await within(panel).findByRole('button', { name: 'Correct' })).toBeInTheDocument();
    expect(within(panel).queryByRole('button', { name: 'Withdraw' })).toBeNull();
    expect(post).not.toHaveBeenCalled();
  }, SLOW);

  it('J054 BP-GRADE-WITHDRAW-001 feature 01: a withdraw grant revoked after sign-in is refused and the grade stays published', async () => {
    signIn('revoked-withdrawer', [], [PUBLISH, CORRECT, WITHDRAW], [PUBLISH, CORRECT]);
    const dialog = await withdraw();

    await expectRefusalShown(dialog);
    expect(within(dialog).queryByTestId('withdrawn-state')).toBeNull();
    expect(versions.map((v) => v.state)).toEqual(['PUBLISHED']);
    expect(post).toHaveBeenCalledTimes(1);
  }, SLOW);
});

describe('J051 BP-GRADE-APPROVE-001 feature 01: the approval screen is reached from the list', () => {
  beforeEach(() => {
    versions = [version(VERSION_2, 2, 'SUBMITTED')];
  });

  it('J051 BP-GRADE-APPROVE-001 FR-021: an administrator goes sidebar, list, approval screen and approves', async () => {
    signIn('administrator', [], ['BP-ASSESSMENT-POLICY-001', 'BP-ASSESSMENT-DEFINE-001', APPROVE, PUBLISH, CORRECT, WITHDRAW]);
    await openFromSidebar();
    // The chain starts at the policy and define screens, offered by the same sidebar.
    expect(screen.getByRole('link', { name: 'Grading Policy' })).toHaveAttribute('href', '/academic/assessment-policies');
    expect(screen.getByRole('link', { name: 'Assessment Definitions' })).toHaveAttribute('href', '/academic/assessment-definitions');
    fireEvent.click(screen.getByRole('link', { name: 'Review approvals for Midterm' }));

    fireEvent.click(await screen.findByLabelText(/I have no conflict of interest/i, {}, PAGE_LOAD));
    fireEvent.change(screen.getByLabelText(/Reason/i), { target: { value: 'Verified' } });
    fireEvent.click(screen.getByRole('button', { name: /^approve/i }));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][0]).toBe(`${BASE}/${VERSION_2}/decision`);
    expect(post.mock.calls[0][1]).toMatchObject({ decision: 'APPROVE', reason: 'Verified' });
    await waitFor(() => expect(screen.getByTestId('grade-state-chip')).toHaveTextContent('Approved'));
  }, SLOW);

  it('J051 BP-GRADE-APPROVE-001 FR-021: without the approve operation the list offers no approval link', async () => {
    signIn('publisher-only', [], [PUBLISH]);
    await openFromSidebar();

    expect(screen.queryByRole('link', { name: 'Review approvals for Midterm' })).toBeNull();
  }, SLOW);
});
