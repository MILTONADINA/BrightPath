/**
 * PREFLIGHT G5.4 on the portal (feature-01 US-01.2, BP-BLUEPRINT-0473; the
 * server half is backend/src/attendance/G5.4.attendance-preflight.spec.ts).
 * A learner who joined and one who left after the roster was loaded are
 * surfaced as a roster conflict naming the change; after Reload the joiner is
 * Unmarked (never defaulted present), the leaver is gone, kept learners keep
 * their local marks, and commit stays blocked until the joiner is marked.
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
const LEARNER_C = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

const policy = {
  id: POLICY,
  version_no: 1,
  status: 'published',
  configuration: { sessions: [{ id: 'morning' }], statuses: ['PRESENT', 'ABSENT'] },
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

const driftRefusal = () =>
  Object.assign(new Error('ATTENDANCE_ROSTER_CONFLICT'), {
    isAxiosError: true,
    response: {
      status: 409,
      data: {
        success: false,
        error: {
          code: 'ATTENDANCE_ROSTER_CONFLICT',
          message: 'Learners joined or left this class since the roster was loaded; reload and review',
          details: { base_roster_version: 3, current_roster_version: 5, added_count: 1, removed_count: 1 },
        },
      },
    },
  });

const mark = (learnerId: string, label: 'Present' | 'Absent') =>
  fireEvent.click(within(screen.getByTestId(`roster-row-${learnerId}`)).getByRole('button', { name: new RegExp(`^${label} for`) }));

describe('G5.4 roster drift on the portal register', () => {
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

  it('G5.4: surfaces the joiner and leaver, then reloads with the joiner Unmarked and commit blocked until marked', async () => {
    api.commitConfiguredSession.mockRejectedValueOnce(driftRefusal());
    render(
      <MemoryRouter initialEntries={[`/attendance/configured/mark?cohort=${COHORT}`]}>
        <ConfiguredSessionMark />
      </MemoryRouter>,
    );
    fireEvent.mouseDown(await screen.findByRole('combobox', { name: 'Session' }));
    fireEvent.click(await screen.findByRole('option', { name: 'morning' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open session' }));
    await screen.findByLabelText('Session roster');
    mark(LEARNER_A, 'Present');
    mark(LEARNER_B, 'Absent');
    fireEvent.click(screen.getByRole('button', { name: 'Commit attendance' }));

    const conflict = await screen.findByTestId('commit-conflict');
    expect(conflict).toHaveTextContent('Roster conflict');
    expect(conflict).toHaveTextContent('1 learner(s) joined and 1 left this class');

    api.getConfiguredSession.mockResolvedValue(session({ roster_version: 5 }));
    api.getFullConfiguredRoster.mockResolvedValue([
      { learner_id: LEARNER_A, status: 'UNMARKED' },
      { learner_id: LEARNER_C, status: 'UNMARKED' },
    ]);
    fireEvent.click(within(conflict).getByRole('button', { name: 'Reload' }));
    await waitFor(() => expect(screen.getByTestId('session-versions')).toHaveTextContent('Roster version 5'));

    expect(screen.queryByTestId(`roster-row-${LEARNER_B}`)).toBeNull();
    expect(within(screen.getByTestId(`roster-row-${LEARNER_C}`)).getByText('Unmarked')).toBeInTheDocument();
    const commit = screen.getByRole('button', { name: 'Commit attendance' });
    expect(commit).toBeDisabled();
    mark(LEARNER_C, 'Absent');
    expect(commit).toBeEnabled();
  });
});
