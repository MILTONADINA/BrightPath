/**
 * J052, J053, J054 — publish, correct and withdraw a grade through the routed
 * screen `/grades/manager` (features/feature-01-academic-publication.md). The
 * route element, guard, capability projection, page, workspace and dialogs are
 * the real ones; only the network and the signed-in session are stand-ins.
 *
 * The page offers Publish, Correct and Withdraw by grade state AND admitted
 * duty (FR-023). The server still decides: a projection that admits a duty the
 * server no longer grants gets 403, and the page must say so and change nothing.
 *
 * The reads follow the backend's duty map (role-grant-module-adapters.ts):
 * the published list needs publish, correct or withdraw; history needs
 * approve, correct or withdraw. Publish alone does not read history.
 */
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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

import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import { sharedRoutes } from '@/routes/shared.routes';
import { emittable } from '@/tests/support/capability-stand-in';

const BASE = '/academic-publication/grades';
const ASSESSMENT = '11111111-1111-4111-8111-111111111111';
const LEARNER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const VERSION_2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const VERSION_3 = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const PUBLISH = 'BP-GRADE-PUBLISH-001';
const CORRECT = 'BP-GRADE-CORRECT-001';
const WITHDRAW = 'BP-GRADE-WITHDRAW-001';
const HISTORY_DUTIES = ['BP-GRADE-APPROVE-001', CORRECT, WITHDRAW];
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
    learner_id: LEARNER, learner_name: 'Amina Otieno', class_name: 'Form 2 East', assessment_id: ASSESSMENT, grade_version_id: current.id, version: current.version,
    value: current.value, value_status: 'ENTERED', max_value: '100', projection_version: current.version,
  }];
}

function refused() {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError('refused', 'ERR_BAD_REQUEST', config, {}, {
    status: 403, statusText: 'Forbidden', headers: {}, config,
    data: { error: { code: 'ACADEMIC.CAPABILITY.NOT_GRANTED', message: 'refused' } },
  });
}

/** Sign in with these legacy roles; the server admits exactly `operations`, the projection lists `offered`. */
function signIn(name: string, roles: string[], operations: string[], offered = operations) {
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
        items: [...emittable(offered)].map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
        meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
      } });
    }
    if (url === '/assessments') {
      return Promise.resolve({ data: [{ id: ASSESSMENT, name: 'Midterm', type: 'exam', max_marks: 100, status: 'published' }] });
    }
    if (url === `${BASE}/awaiting-publication`) {
      const approved = versions[0]?.state === 'APPROVED' ? [versions[0]] : [];
      return Promise.resolve({ data: {
        items: approved.map((v) => ({ assessment_name: 'Midterm', subject_name: 'Mathematics', learner_name: 'Amina Otieno', version: v })),
        pagination: 'LIVE_KEYSET', next_cursor: null,
      } });
    }
    if (url === `${BASE}/published`) {
      if (![PUBLISH, CORRECT, WITHDRAW].some((duty) => operations.includes(duty))) return Promise.reject(refused());
      return Promise.resolve({ data: { items: publishedRows(), pagination: 'LIVE_KEYSET', next_cursor: null } });
    }
    if (url === `${BASE}/history/${LEARNER}`) {
      if (!HISTORY_DUTIES.some((duty) => operations.includes(duty))) return Promise.reject(refused());
      return Promise.resolve({ data: { items: [...versions], pagination: 'LIVE_KEYSET', next_before_version: null } });
    }
    return Promise.reject(new Error(`unexpected read ${url}`));
  });
  post.mockImplementation((url: string, body: Record<string, string>) => {
    const acts = [
      { path: `${BASE}/${VERSION_2}/publication`, duty: PUBLISH, next: () => version(VERSION_3, 3, 'PUBLISHED') },
      { path: `${BASE}/${VERSION_2}/corrections`, duty: CORRECT, next: () => version(VERSION_3, 3, 'SUBMITTED', body.value, body.reason) },
      { path: `${BASE}/${VERSION_2}/withdrawal`, duty: WITHDRAW, next: () => version(VERSION_3, 3, 'WITHDRAWN', '70', body.reason) },
    ];
    const act = acts.find((candidate) => candidate.path === url);
    if (!act) return Promise.reject(new Error(`unexpected write ${url}`));
    if (!operations.includes(act.duty)) return Promise.reject(refused());
    const appended = act.next();
    versions = [appended, ...versions];
    return Promise.resolve({ data: appended });
  });
}

/** Open the routed screen and its publication workspace for the assessment. */
async function openWorkspace() {
  renderScreen();
  fireEvent.click(await screen.findByRole('button', { name: 'Manage publication for Midterm' }, PAGE_LOAD));
  return screen.findByTestId('grade-lifecycle-workspace');
}

function renderScreen() {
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
}

/** From the Published tab, open the learner's history. */
async function openHistoryFromPublished() {
  fireEvent.click(await screen.findByRole('button', { name: 'History & actions' }));
  return screen.findByTestId('grade-history-panel');
}

/** An approved version is not published yet: publish it from the awaiting list (FR-022). */
async function openAwaiting() {
  fireEvent.click(await screen.findByRole('tab', { name: 'Awaiting publication' }, PAGE_LOAD));
}

/** History tab: the learner is chosen from the list by name and class. */
async function chooseLearner() {
  fireEvent.click(await screen.findByRole('tab', { name: 'History' }));
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: 'Learner' }));
  fireEvent.click(await screen.findByRole('option', { name: /Amina Otieno.*Form 2 East/ }));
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
    renderScreen();
    await openAwaiting();
    fireEvent.click(await screen.findByRole('button', { name: 'Publish Midterm for learner Amina Otieno' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Publish to authorized staff' }));
  }

  beforeEach(() => {
    versions = [version(VERSION_2, 2, 'APPROVED')];
  });

  it('J052 BP-GRADE-PUBLISH-001 feature 01: an admitted user publishes the approved version and sees it published', async () => {
    signIn('administrator', [], [PUBLISH, CORRECT, WITHDRAW]);
    await publish();

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expectOneWrite(`${BASE}/${VERSION_2}/publication`, { audience: 'AUTHORIZED_STAFF' });

    fireEvent.click(screen.getByRole('tab', { name: 'Assessments' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Manage publication for Midterm' }));
    const row = await screen.findByTestId(`published-row-${LEARNER}`);
    expect(row).toHaveTextContent('70 / 100');
    const panel = await chooseLearner();
    expect(within(await historyLine(3)).getByText('Published')).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: 'Withdraw' })).toBeInTheDocument();
    expect(within(panel).queryByRole('button', { name: 'Publish' })).toBeNull();
  }, SLOW);

  it('J052 BP-GRADE-PUBLISH-001 feature 01: a user without the publish duty is refused and nothing is published', async () => {
    signIn('publish-since-revoked', ['admin'], [WITHDRAW], [PUBLISH, WITHDRAW]);
    await publish();

    const dialog = await screen.findByRole('dialog');
    await expectRefusalShown(dialog);
    expect(versions.map((v) => v.state)).toEqual(['APPROVED']);
    expect(screen.queryByTestId('history-version-3')).toBeNull();
    expect(post).toHaveBeenCalledTimes(1);
  }, SLOW);
});

describe('J053 BP-GRADE-CORRECT-001 feature 01: correct through /grades/manager', () => {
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

  it('J053 BP-GRADE-CORRECT-001 feature 01: a user without the correct duty is refused and the grade is unchanged', async () => {
    signIn('correct-since-revoked', [], [PUBLISH, WITHDRAW], [PUBLISH, CORRECT, WITHDRAW]);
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

  it('J054 BP-GRADE-WITHDRAW-001 feature 01: a user without the withdraw duty is refused and the grade stays published', async () => {
    signIn('withdraw-since-revoked', [], [PUBLISH, CORRECT], [PUBLISH, CORRECT, WITHDRAW]);
    const dialog = await withdraw();

    await expectRefusalShown(dialog);
    expect(within(dialog).queryByTestId('withdrawn-state')).toBeNull();
    expect(versions.map((v) => v.state)).toEqual(['PUBLISHED']);
    expect(post).toHaveBeenCalledTimes(1);
  }, SLOW);
});

describe('J053 J054 BP-GRADE-CORRECT-001 feature 01 FR-023: a single duty on /grades/manager', () => {
  beforeEach(() => {
    versions = [version(VERSION_2, 2, 'PUBLISHED')];
  });

  it.each([
    ['correct', CORRECT, 'Correct', 'Withdraw'],
    ['withdraw', WITHDRAW, 'Withdraw', 'Correct'],
  ])('FR-023-AC-003 BP-GRADE-CORRECT-001: a holder of only the %s duty reaches the published grade and is offered that act alone', async (name, duty, offered, other) => {
    signIn(`only-${name}`, [], [duty]);
    await openWorkspace();
    const panel = await openHistoryFromPublished();
    expect(within(panel).getByRole('button', { name: offered })).toBeInTheDocument();
    expect(within(panel).queryByRole('button', { name: other })).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Published grades' })).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Awaiting publication' })).toBeNull();
  }, SLOW);
});

describe('J053 BP-GRADE-CORRECT-001 feature 01 FR-024: names, never ids', () => {
  beforeEach(() => {
    versions = [version(VERSION_2, 2, 'PUBLISHED')];
  });

  it('FR-024-AC-002 the published table and History name the learner and class and ask for no id', async () => {
    signIn('administrator', [], [PUBLISH, CORRECT, WITHDRAW]);
    await openWorkspace();
    const row = await screen.findByTestId(`published-row-${LEARNER}`);
    expect(row).toHaveTextContent('Amina Otieno');
    expect(row).toHaveTextContent('Form 2 East');
    expect(document.body.textContent).not.toContain(LEARNER);
    await chooseLearner();
    expect(screen.queryByRole('textbox', { name: /learner/i })).toBeNull();
    expect(document.body.textContent).not.toContain(LEARNER);
  }, SLOW);

  it('FR-024-AC-003 a failed learner list says so and offers a retry, never an empty list', async () => {
    signIn('administrator', [], [PUBLISH, CORRECT, WITHDRAW]);
    const answer = get.getMockImplementation()!;
    get.mockImplementation((url: string) =>
      url === `${BASE}/published` ? Promise.reject(new Error('down')) : answer(url));
    await openWorkspace();
    fireEvent.click(await screen.findByRole('tab', { name: 'History' }));
    expect(await screen.findByText('Could not load. Try again.')).toBeInTheDocument();
    expect(screen.queryByText('No grade on this assessment is currently published.')).toBeNull();
    get.mockImplementation(answer);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('combobox', { name: 'Learner' })).toBeInTheDocument();
  }, SLOW);
});
