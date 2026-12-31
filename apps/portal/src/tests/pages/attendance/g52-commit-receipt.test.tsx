/**
 * PREFLIGHT G5.2 (FIRST_SCHOOL_PORTAL_V1, checklist line 129) for the portal
 * attendance commit (BP-ATTENDANCE-COMMIT-001 through the configured session
 * screen). UX_SPEC: "Committed/already committed requires authoritative
 * receipt"; "Indeterminate: never invite a non-idempotent repeat". Profile
 * section 4: "Unsaved form input on a device is lost when the device or tab
 * is lost, and the UI says so."
 *
 * - no saved or committed state is shown before the server's 2xx receipt;
 * - a dropped network (no response) and a 5xx leave an indeterminate state,
 *   never a success, and the retry reuses the same intent;
 * - uncommitted marks are labelled as living only on this page, and a
 *   same-tab reload honestly comes back without them while keeping the intent.
 */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  getCurrentPolicy: vi.fn(),
  listMarkableCohorts: vi.fn(),
  openConfiguredSession: vi.fn(),
  getConfiguredSession: vi.fn(),
  getFullConfiguredRoster: vi.fn(),
  commitConfiguredSession: vi.fn(),
}));

vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: () => false,
  useCapabilityProjection: () => ({ status: 'ready', admitted: new Set<string>(), fetchedAtMs: 0 }),
}));
vi.mock('@/lib/api/attendance-configured', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api/attendance-configured')>(
    '@/lib/api/attendance-configured',
  );
  return { ...actual, ...api };
});
vi.mock('@/lib/api/classes', () => ({
  fetchClasses: vi.fn().mockResolvedValue([{ id: '33333333-3333-4333-8333-333333333333', name: 'Grade 4 Blue' }]),
}));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' }, isLoading: false }),
}));
vi.mock('@/hooks/useStableTenantDay', () => ({
  useStableTenantDay: () => '2026-11-10',
}));

import ConfiguredSessionMark from '@/pages/attendance/ConfiguredSessionMark';

const COHORT = '33333333-3333-4333-8333-333333333333';
const POLICY = '55555555-5555-4555-8555-555555555555';
const SESSION_AM = '77777777-7777-4777-8777-000000000001';
const LEARNER_A = '88888888-8888-4888-8888-888888888888';
const LEARNER_B = '99999999-9999-4999-8999-999999999999';

const policy = {
  id: POLICY,
  version_no: 1,
  status: 'published',
  configuration: { sessions: [{ id: 'morning' }], statuses: ['PRESENT', 'ABSENT'] },
  published_by: 'u1',
  published_at: '2026-11-10T07:00:00Z',
  created_at: '2026-11-10T06:00:00Z',
};
const session = {
  id: SESSION_AM,
  organization_id: 'org',
  cohort_id: COHORT,
  session_date: '2026-11-10',
  configured_session_id: 'morning',
  policy_version_id: POLICY,
  roster_version: 3,
  status: 'open',
  opened_at: '2026-11-10T06:00:00Z',
};
const receipt = {
  commit_id: 'c1', session_id: SESSION_AM, intent_id: 'x', effect_id: 'effect-777',
  base_roster_version: 3, policy_version_id: POLICY, entry_count: 2, status: 'committed',
  committed_at: '2026-11-10T09:00:00Z',
};

const networkDrop = () => Object.assign(new Error('Network Error'), { isAxiosError: true, response: undefined });
const serverError = () =>
  Object.assign(new Error('bad gateway'), {
    isAxiosError: true,
    response: { status: 502, data: { success: false, error: { code: 'UPSTREAM', message: 'bad gateway' } } },
  });

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={[`/attendance/configured/mark?cohort=${COHORT}`]}>
      <ConfiguredSessionMark />
    </MemoryRouter>,
  );

async function openAndMarkAll() {
  const view = renderPage();
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: 'Session' }));
  fireEvent.click(await screen.findByRole('option', { name: 'morning' }));
  fireEvent.click(screen.getByRole('button', { name: 'Open session' }));
  await screen.findByLabelText('Session roster');
  for (const id of [LEARNER_A, LEARNER_B]) {
    fireEvent.click(within(screen.getByTestId(`roster-row-${id}`)).getByRole('button', { name: /^Present for/ }));
  }
  return view;
}

const SAVED_WORDING = /attendance committed|saved(?! until| yet)|effect id/i;

function expectNoSavedState() {
  expect(screen.queryByTestId('commit-success')).toBeNull();
  expect(screen.queryByText(SAVED_WORDING)).toBeNull();
}

describe('G5.2 attendance commit: saved only with a server receipt', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    api.getCurrentPolicy.mockResolvedValue(policy);
    api.listMarkableCohorts.mockResolvedValue([{ id: COHORT, name: 'Grade 4 Blue' }]);
    api.openConfiguredSession.mockResolvedValue(session);
    api.getConfiguredSession.mockResolvedValue(session);
    api.getFullConfiguredRoster.mockResolvedValue([
      { learner_id: LEARNER_A, status: 'UNMARKED' },
      { learner_id: LEARNER_B, status: 'UNMARKED' },
    ]);
  });

  it('shows no saved state while the commit awaits its 2xx, then the server receipt', async () => {
    let answer: (value: typeof receipt) => void = () => undefined;
    api.commitConfiguredSession.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
    await openAndMarkAll();
    fireEvent.click(screen.getByRole('button', { name: 'Commit attendance' }));

    expect(await screen.findByTestId('commit-pending')).toHaveTextContent('Not saved until the server confirms it.');
    expectNoSavedState();
    expect(api.commitConfiguredSession).toHaveBeenCalledTimes(1);

    await act(async () => answer(receipt));
    expect(await screen.findByTestId('commit-success')).toHaveTextContent('effect-777');
    expect(screen.queryByTestId('commit-pending')).toBeNull();
    expect(screen.queryByTestId('commit-unsaved-notice')).toBeNull();
  });

  it.each([
    ['a network drop (no response)', networkDrop],
    ['a 5xx answer', serverError],
  ])('leaves %s indeterminate, never saved, and retries the same intent', async (_name, failure) => {
    api.commitConfiguredSession.mockRejectedValueOnce(failure()).mockResolvedValueOnce(receipt);
    await openAndMarkAll();
    fireEvent.click(screen.getByRole('button', { name: 'Commit attendance' }));

    expect(await screen.findByTestId('commit-indeterminate')).toHaveTextContent('Not confirmed yet');
    expectNoSavedState();
    expect(screen.getByTestId('commit-unsaved-notice')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Retry commit' }));
    expect(await screen.findByTestId('commit-success')).toHaveTextContent('effect-777');
    const intents = api.commitConfiguredSession.mock.calls.map(([, body]) => body.intent_id);
    expect(intents).toHaveLength(2);
    expect(intents[0]).toBe(intents[1]);
  });

  it('says uncommitted marks are page-local; a same-tab reload loses them but keeps the intent', async () => {
    api.commitConfiguredSession.mockRejectedValueOnce(networkDrop()).mockResolvedValueOnce(receipt);
    const first = await openAndMarkAll();
    expect(screen.getByTestId('commit-unsaved-notice')).toHaveTextContent(
      'Not saved yet: these marks are only on this page. Closing or reloading this tab, or losing this device, loses them.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Commit attendance' }));
    await screen.findByTestId('commit-indeterminate');

    first.unmount(); // the tab reloads
    renderPage();
    fireEvent.mouseDown(await screen.findByRole('combobox', { name: 'Session' }));
    fireEvent.click(await screen.findByRole('option', { name: 'morning' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open session' }));
    await screen.findByLabelText('Session roster');

    expect(screen.getByTestId('marked-count')).toHaveTextContent('0 of 2 learners marked');
    expect(screen.getByRole('button', { name: 'Commit attendance' })).toBeDisabled();
    expectNoSavedState();

    for (const id of [LEARNER_A, LEARNER_B]) {
      fireEvent.click(within(screen.getByTestId(`roster-row-${id}`)).getByRole('button', { name: /^Present for/ }));
    }
    fireEvent.click(screen.getByRole('button', { name: 'Commit attendance' }));
    await screen.findByTestId('commit-success');
    const intents = api.commitConfiguredSession.mock.calls.map(([, body]) => body.intent_id);
    expect(intents[0]).toBe(intents[1]);
  });
});
