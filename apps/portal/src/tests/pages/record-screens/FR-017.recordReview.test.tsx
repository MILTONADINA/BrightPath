/**
 * Feature 03 FR-023 (LR-AC-10) and feature 62 SR-014 (SR-AC14): a revocation
 * sends its reason, the second person reads the whole draft against the version
 * in force, and the screen opens a family the person may open.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: { request: state.request } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'school-1' }),
}));

import LearnerRecordsPage from '@/pages/record-screens/LearnerRecordsPage';
import StaffRecordsPage from '@/pages/record-screens/StaffRecordsPage';

interface Call {
  method: string;
  url: string;
  params?: Record<string, string>;
  data?: Record<string, unknown>;
}

const calls = () => state.request.mock.calls.map(([call]) => call as Call);
const page = (data: unknown[]) => ({ data: { data, meta: { nextCursor: null } } });
const refused = () => Promise.reject({ response: { status: 403, data: {} } });

const NAMES: Record<string, string> = {
  's-1': 'Zawadi Learner',
  't-1': 'Lions',
  't-2': 'Zebras',
  'f-1': 'Amani Otieno',
  'd-1': 'Sciences',
};

const learnerRow = (over: object) => ({
  version_id: 'v-1',
  record_id: 'r-1',
  school_id: 'school-1',
  student_id: 's-1',
  version: 1,
  action: 'SET',
  reason: null,
  drafted_at: '2026-02-01T00:00:00.000Z',
  published_at: '2026-02-02T00:00:00.000Z',
  ...over,
});

function serve(answer: (call: Call) => Promise<unknown> | unknown) {
  state.request.mockImplementation(async (call: Call) => {
    if (call.url.endsWith('/school-records/choices')) {
      const ids = call.params?.ids?.split(',') ?? Object.keys(NAMES);
      return page(ids.map((id) => ({ id, display_name: NAMES[id] ?? id, position: null })));
    }
    return answer(call);
  });
}

const show = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      {ui}
    </QueryClientProvider>
  );

const cells = (name: string) =>
  within(screen.getByRole('rowheader', { name }).closest('tr') as HTMLElement)
    .getAllByRole('cell')
    .map((cell) => cell.textContent);

beforeEach(() => {
  state.request.mockReset();
});

describe('learner record screen', () => {
  it('LR-AC-10 asks why before a revocation and sends the reason', async () => {
    serve((call) =>
      call.method === 'GET'
        ? page([learnerRow({ content: { title: 'Relay' } })])
        : { data: { data: {} } }
    );
    show(<LearnerRecordsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Revoke' }));
    const dialog = await screen.findByRole('dialog');
    const confirm = within(dialog).getByRole('button', { name: 'Draft revocation' });
    expect(confirm).toBeDisabled();
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Reason' }), {
      target: { value: ' Wrong learner ' },
    });
    fireEvent.click(confirm);
    await waitFor(() => expect(calls().some((c) => c.method === 'POST')).toBe(true));
    const sent = calls().find((c) => c.method === 'POST')!;
    expect(sent.url).toBe('/learner-records/student-achievement/versions');
    expect(sent.data).toEqual({
      intent_id: expect.any(String),
      student_id: 's-1',
      record_id: 'r-1',
      base_version: 1,
      action: 'REVOKE',
      reason: 'Wrong learner',
    });
  });

  it('LR-AC-10 shows the whole draft, who drafted it and what changes', async () => {
    serve(() =>
      page([
        learnerRow({
          version_id: 'v-2',
          version: 2,
          published_at: null,
          reason: 'Moved teams',
          drafted_by_name: 'Baraka Mwangi',
          content: {
            team_id: 't-2',
            position: 'Keeper',
            jersey_number: 9,
            joined_date: '2026-03-01',
          },
          in_force: {
            version: 1,
            content: {
              team_id: 't-1',
              position: 'Keeper',
              jersey_number: 4,
              joined_date: '2026-03-01',
            },
          },
        }),
      ])
    );
    show(<LearnerRecordsPage />);
    fireEvent.click(screen.getByRole('tab', { name: 'Team membership' }));
    expect(await screen.findByText(/Drafted by Baraka Mwangi/)).toBeInTheDocument();
    expect(screen.getByText('Reason: Moved teams')).toBeInTheDocument();
    // The names come from the choices read.
    expect(await screen.findByRole('cell', { name: 'Zebras' })).toBeInTheDocument();
    expect(cells('Team')).toEqual(['Lions', 'Zebras', 'Changed']);
    expect(cells('Position in the team')).toEqual(['Keeper', 'Keeper', '']);
    expect(cells('Jersey number')).toEqual(['4', '9', 'Changed']);
    expect(cells('Joined on')).toEqual(['2026-03-01', '2026-03-01', '']);
  });

  it('LR-AC-10 marks the reason of a change required', async () => {
    serve(() => page([learnerRow({ content: { title: 'Relay' } })]));
    show(<LearnerRecordsPage />);
    expect(await screen.findByRole('textbox', { name: 'Reason (optional)' })).not.toBeRequired();
    fireEvent.click(await screen.findByRole('button', { name: 'Change' }));
    expect(screen.getByRole('textbox', { name: 'Reason' })).toBeRequired();
  });

  it('LR-AC-10 opens the first family the person may open', async () => {
    serve((call) => (call.url.includes('sports-team-membership') ? page([]) : refused()));
    show(<LearnerRecordsPage />);
    await waitFor(() =>
      expect(screen.getByRole('tab', { name: 'Team membership' })).toHaveAttribute(
        'aria-selected',
        'true'
      )
    );
  });
});

describe('staff record screen', () => {
  const row = (over: object) => ({
    id: 'v-1',
    record_key: 'k-1',
    version_no: 1,
    ends: false,
    effective_from: '2026-01-01T00:00:00.000Z',
    reason: 'Appointment',
    published_at: null,
    payload: { staff_id: 'f-1', department_id: 'd-1', is_primary: true, role_in_dept: 'Head' },
    ...over,
  });

  it('SR-AC14 shows role, main flag, drafter and the change against the version in force', async () => {
    serve(() =>
      page([
        row({
          version_no: 2,
          drafted_by_name: 'Baraka Mwangi',
          in_force: {
            version_no: 1,
            payload: {
              staff_id: 'f-1',
              department_id: 'd-1',
              is_primary: false,
              role_in_dept: null,
            },
          },
        }),
      ])
    );
    show(<StaffRecordsPage />);
    expect(await screen.findByText(/Drafted by Baraka Mwangi/)).toBeInTheDocument();
    await waitFor(
      () => expect(cells('Staff member')).toEqual(['Amani Otieno', 'Amani Otieno', '']),
      { timeout: 10_000 }
    );
    expect(cells('Role in the department')).toEqual(['Not given', 'Head', 'Changed']);
    expect(cells('Main department')).toEqual(['No', 'Yes', 'Changed']);
  });

  it('SR-AC14 opens the first family the person may open', async () => {
    serve((call) => (call.url.includes('subject-assignments') ? page([]) : refused()));
    show(<StaffRecordsPage />);
    await waitFor(() =>
      expect(screen.getByRole('tab', { name: 'Subject assignments' })).toHaveAttribute(
        'aria-selected',
        'true'
      )
    );
  });
});
