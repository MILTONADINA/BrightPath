import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import {
  ELSEWHERE_TEXT,
  LEAVE_PROBE_NAME,
  renderWithLeaveProbe,
} from '@/tests/components/unsaved-input/guarded-screen-harness';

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
    '@/lib/api/attendance-configured'
  );
  return { ...actual, ...api };
});
vi.mock('@/lib/api/classes', () => ({
  fetchClasses: vi
    .fn()
    .mockResolvedValue([{ id: '33333333-3333-4333-8333-333333333333', name: 'Grade 4 Blue' }]),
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
const PAGE_PATH = `/attendance/configured/mark?cohort=${COHORT}`;

const policy = {
  id: POLICY,
  version_no: 1,
  status: 'published',
  configuration: {
    sessions: [{ id: 'morning' }, { id: 'afternoon' }],
    statuses: ['PRESENT', 'ABSENT'],
  },
  published_by: 'u1',
  published_at: '2026-11-10T07:00:00Z',
  created_at: '2026-11-10T06:00:00Z',
};

const session = () => ({
  id: SESSION_AM,
  organization_id: 'org',
  cohort_id: COHORT,
  session_date: '2026-11-10',
  configured_session_id: 'morning',
  policy_version_id: POLICY,
  roster_version: 3,
  status: 'open',
  opened_at: '2026-11-10T06:00:00Z',
});

const axiosRefusal = (status: number, code: string) =>
  Object.assign(new Error(code), {
    isAxiosError: true,
    response: { status, data: { success: false, error: { code, message: code, details: null } } },
  });

const mark = (learnerId: string, label: 'Present' | 'Absent') =>
  fireEvent.click(
    within(screen.getByTestId(`roster-row-${learnerId}`)).getByRole('button', {
      name: new RegExp(`^${label} for`),
    })
  );

async function openMorningAndMarkAll() {
  renderWithLeaveProbe(<ConfiguredSessionMark />, PAGE_PATH);
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: 'Session' }));
  fireEvent.click(await screen.findByRole('option', { name: 'morning' }));
  fireEvent.click(screen.getByRole('button', { name: 'Open session' }));
  await screen.findByLabelText('Session roster');
  mark(LEARNER_A, 'Present');
  mark(LEARNER_B, 'Absent');
}

describe('G5.8 unsaved input: attendance marking', () => {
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

  it('reopening waits for discard; Stay keeps marks and Leave opens the replacement', async () => {
    await openMorningAndMarkAll();
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Session' }));
    fireEvent.click(await screen.findByRole('option', { name: 'afternoon' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open session' }));
    expect(await screen.findByRole('dialog', { name: 'Leave this page?' })).toBeInTheDocument();
    expect(api.openConfiguredSession).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByText('Unmarked')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Open session' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
    await waitFor(() => expect(api.openConfiguredSession).toHaveBeenCalledTimes(2));
    expect(api.openConfiguredSession).toHaveBeenLastCalledWith(
      expect.objectContaining({ configured_session_id: 'afternoon' })
    );
    await waitFor(() => expect(screen.getAllByText('Unmarked')).toHaveLength(2));
  });

  it('keeps navigation guarded during roster reconciliation with local marks', async () => {
    api.commitConfiguredSession.mockRejectedValue(axiosRefusal(409, 'ATTENDANCE_ROSTER_CONFLICT'));
    api.getConfiguredSession.mockImplementation(() => new Promise(() => {}));
    await openMorningAndMarkAll();
    fireEvent.click(screen.getByRole('button', { name: 'Commit attendance' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Reload' }));
    expect(await screen.findByLabelText('Loading session')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    expect(await screen.findByRole('dialog', { name: 'Leave this page?' })).toBeInTheDocument();
    expect(screen.queryByText(ELSEWHERE_TEXT)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByText('Unmarked')).toBeNull();
  });

  it('keeps local marks guarded when reconciliation reports a committed session without a receipt', async () => {
    api.commitConfiguredSession.mockRejectedValue(
      axiosRefusal(409, 'ATTENDANCE_SESSION_COMMITTED')
    );
    await openMorningAndMarkAll();
    fireEvent.click(screen.getByRole('button', { name: 'Commit attendance' }));
    await screen.findByTestId('commit-closed');
    fireEvent.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    expect(await screen.findByRole('dialog', { name: 'Leave this page?' })).toBeInTheDocument();
    expect(screen.queryByText(ELSEWHERE_TEXT)).toBeNull();
  });

  it('warns on in-app navigation with unsaved marks, and Stay keeps them', async () => {
    await openMorningAndMarkAll();

    fireEvent.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByText('Unmarked')).toBeNull();
    expect(screen.queryByText(ELSEWHERE_TEXT)).toBeNull();
  });

  it('Leave discards the marks and navigates away', async () => {
    await openMorningAndMarkAll();

    fireEvent.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
    expect(await screen.findByText(ELSEWHERE_TEXT)).toBeInTheDocument();
  });

  it('a refused commit keeps every mark and shows the refusal; leaving still warns', async () => {
    api.commitConfiguredSession.mockRejectedValue(axiosRefusal(409, 'ATTENDANCE_TEST_REFUSAL'));
    await openMorningAndMarkAll();
    fireEvent.click(screen.getByRole('button', { name: 'Commit attendance' }));

    await waitFor(() => expect(api.commitConfiguredSession).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByTestId('commit-success')).toBeNull());
    expect(screen.queryByText('Unmarked')).toBeNull();

    fireEvent.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('a committed session does not warn when leaving', async () => {
    api.commitConfiguredSession.mockResolvedValue({
      commit_id: 'c1',
      session_id: SESSION_AM,
      intent_id: 'x',
      effect_id: 'effect-123',
      base_roster_version: 3,
      policy_version_id: POLICY,
      entry_count: 2,
      status: 'committed',
      committed_at: '2026-11-10T09:00:00Z',
    });
    await openMorningAndMarkAll();
    fireEvent.click(screen.getByRole('button', { name: 'Commit attendance' }));
    expect(await screen.findByTestId('commit-success')).toHaveTextContent('effect-123');

    fireEvent.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    expect(await screen.findByText(ELSEWHERE_TEXT)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
