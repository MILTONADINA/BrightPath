/**
 * Row FR-017 (BP-ATTENDANCE-SESSION-001) with FR-006/FR-007 on the portal.
 * The marking page opens one configured session for a cohort, date and
 * configured session id; the roster starts UNMARKED; commit stays blocked until
 * every learner is deliberately marked; the commit intent is stable across a
 * lost response and a conflict reload; a typed roster conflict is shown with
 * both versions; success shows the server effect_id. No mark-all control exists.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
  configuration: { sessions: [{ id: 'morning' }, { id: 'afternoon' }], statuses: ['PRESENT', 'ABSENT'] },
  published_by: 'u1',
  published_at: '2026-11-10T07:00:00Z',
  created_at: '2026-11-10T06:00:00Z',
};

const session = (overrides: Record<string, unknown> = {}) => ({
  id: SESSION_AM,
  organization_id: 'org',
  cohort_id: COHORT,
  session_date: '2026-11-10',
  configured_session_id: 'morning',
  policy_version_id: POLICY,
  roster_version: 3,
  status: 'open',
  opened_at: '2026-11-10T06:00:00Z',
  ...overrides,
});

const axiosRefusal = (status: number, code: string, details: Record<string, unknown> | null = null) =>
  Object.assign(new Error(code), {
    isAxiosError: true,
    response: { status, data: { success: false, error: { code, message: code, details } } },
  });
const lostResponse = () => Object.assign(new Error('timeout'), { isAxiosError: true, response: undefined });

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={[`/attendance/configured/mark?cohort=${COHORT}`]}>
      <ConfiguredSessionMark />
    </MemoryRouter>,
  );

async function openMorning() {
  renderPage();
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: 'Session' }));
  fireEvent.click(await screen.findByRole('option', { name: 'morning' }));
  fireEvent.click(screen.getByRole('button', { name: 'Open session' }));
  await screen.findByLabelText('Session roster');
}

const mark = (learnerId: string, label: 'Present' | 'Absent') =>
  fireEvent.click(within(screen.getByTestId(`roster-row-${learnerId}`)).getByRole('button', { name: new RegExp(`^${label} for`) }));

describe('FR-017 configured session marking', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    api.getCurrentPolicy.mockResolvedValue(policy);
    api.listMarkableCohorts.mockResolvedValue([{ id: COHORT, name: 'Grade 4 Blue' }]);
    api.openConfiguredSession.mockResolvedValue(session());
    api.getConfiguredSession.mockResolvedValue(session());
    api.getFullConfiguredRoster.mockResolvedValue([
      { learner_id: LEARNER_A, status: 'UNMARKED' },
      { learner_id: LEARNER_B, status: 'UNMARKED' },
    ]);
  });

  it('refuses to open anything when no policy is published', async () => {
    api.getCurrentPolicy.mockResolvedValue(null);
    renderPage();
    expect(await screen.findByTestId('no-policy')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Open session' })).toBeNull();
  });

  it('opens the chosen configured session for the cohort and local date', async () => {
    await openMorning();
    const [input] = api.openConfiguredSession.mock.calls[0];
    expect(input).toMatchObject({ cohort_id: COHORT, session_date: '2026-11-10', configured_session_id: 'morning' });
    expect(input.intent_id).toMatch(/[0-9a-f-]{36}/);
    expect(screen.getByTestId('session-versions')).toHaveTextContent('Roster version 3');
  });

  it('starts every learner UNMARKED, has no mark-all control and blocks commit until all are marked', async () => {
    await openMorning();
    expect(screen.getAllByText('Unmarked')).toHaveLength(2);
    expect(screen.queryByText(/mark all/i)).toBeNull();
    const commit = screen.getByRole('button', { name: 'Commit attendance' });
    expect(commit).toBeDisabled();

    mark(LEARNER_A, 'Present');
    expect(commit).toBeDisabled();
    mark(LEARNER_B, 'Absent');
    expect(commit).toBeEnabled();
  });

  it('commits the complete aggregate with its versions and shows the effect id', async () => {
    api.commitConfiguredSession.mockResolvedValue({
      commit_id: 'c1', session_id: SESSION_AM, intent_id: 'x', effect_id: 'effect-123',
      base_roster_version: 3, policy_version_id: POLICY, entry_count: 2, status: 'committed',
      committed_at: '2026-11-10T09:00:00Z',
    });
    await openMorning();
    mark(LEARNER_A, 'Present');
    mark(LEARNER_B, 'Absent');
    fireEvent.click(screen.getByRole('button', { name: 'Commit attendance' }));

    expect(await screen.findByTestId('commit-success')).toHaveTextContent('effect-123');
    const [sessionId, body] = api.commitConfiguredSession.mock.calls[0];
    expect(sessionId).toBe(SESSION_AM);
    expect(body).toMatchObject({
      base_roster_version: 3,
      policy_version_id: POLICY,
      marks: [
        { learner_id: LEARNER_A, status: 'PRESENT' },
        { learner_id: LEARNER_B, status: 'ABSENT' },
      ],
    });
  });

  it('retries a lost response with the same intent', async () => {
    api.commitConfiguredSession.mockRejectedValueOnce(lostResponse()).mockResolvedValueOnce({
      commit_id: 'c1', session_id: SESSION_AM, intent_id: 'x', effect_id: 'effect-123',
      base_roster_version: 3, policy_version_id: POLICY, entry_count: 2, status: 'committed',
      committed_at: '2026-11-10T09:00:00Z',
    });
    await openMorning();
    mark(LEARNER_A, 'Present');
    mark(LEARNER_B, 'Present');
    fireEvent.click(screen.getByRole('button', { name: 'Commit attendance' }));
    expect(await screen.findByTestId('commit-indeterminate')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Retry commit' }));
    await screen.findByTestId('commit-success');
    const intents = api.commitConfiguredSession.mock.calls.map(([, body]) => body.intent_id);
    expect(intents[0]).toBe(intents[1]);
  });

  it('shows a typed roster conflict with both versions; reload keeps the intent and the marks', async () => {
    api.commitConfiguredSession.mockRejectedValueOnce(
      axiosRefusal(409, 'ATTENDANCE_ROSTER_CONFLICT', { base_roster_version: 3, current_roster_version: 4 }),
    );
    await openMorning();
    mark(LEARNER_A, 'Present');
    mark(LEARNER_B, 'Absent');
    fireEvent.click(screen.getByRole('button', { name: 'Commit attendance' }));

    const conflict = await screen.findByTestId('commit-conflict');
    expect(conflict).toHaveTextContent('Roster conflict');
    expect(conflict).toHaveTextContent('roster version 3');
    expect(conflict).toHaveTextContent('current version is 4');

    api.getConfiguredSession.mockResolvedValue(session({ roster_version: 4 }));
    fireEvent.click(within(conflict).getByRole('button', { name: 'Reload' }));
    await waitFor(() => expect(screen.getByTestId('session-versions')).toHaveTextContent('Roster version 4'));
    // Local marks survived the reload; commit is immediately possible again.
    const commit = screen.getByRole('button', { name: 'Commit attendance' });
    expect(commit).toBeEnabled();

    api.commitConfiguredSession.mockResolvedValueOnce({
      commit_id: 'c1', session_id: SESSION_AM, intent_id: 'x', effect_id: 'effect-9',
      base_roster_version: 4, policy_version_id: POLICY, entry_count: 2, status: 'committed',
      committed_at: '2026-11-10T09:00:00Z',
    });
    fireEvent.click(commit);
    await screen.findByTestId('commit-success');
    const [first, second] = api.commitConfiguredSession.mock.calls.map(([, body]) => body);
    expect(second.intent_id).toBe(first.intent_id);
    expect(second.base_roster_version).toBe(4);
  });

  it('shows a session another teacher already committed as closed, with no commit button', async () => {
    api.openConfiguredSession.mockResolvedValue(session({ status: 'committed' }));
    api.getFullConfiguredRoster.mockResolvedValue([
      { learner_id: LEARNER_A, status: 'PRESENT' },
      { learner_id: LEARNER_B, status: 'ABSENT' },
    ]);
    await openMorning();
    expect(screen.getByTestId('commit-closed')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Commit attendance' })).toBeNull();
  });
});
