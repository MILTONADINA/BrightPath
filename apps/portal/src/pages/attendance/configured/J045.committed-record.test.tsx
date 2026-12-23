/**
 * Audit item J045: the attendance session screen shows the committed record of a
 * session through the published read, read-only (feature-31 Screen Requirements).
 */
import { API_OPERATIONS } from '@brightpath/shared/api';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { resolve } from 'node:path';

vi.mock('@/lib/api/backend-api-client', async () => {
  const { default: client } = await import('axios');
  return { backendApi: client.create() };
});
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' }, isLoading: false }),
}));
vi.mock('@/hooks/useStableTenantDay', () => ({ useStableTenantDay: () => '2026-12-22' }));
vi.mock('@/hooks/useUnsavedInputGuard', () => ({
  useUnsavedInputGuard: () => undefined,
  useGuardedLeave: () => (fn: () => void) => fn(),
}));
const admission = vi.hoisted(() => ({ admitted: new Set<string>() }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: (id: string) => admission.admitted.has(id),
  useCapabilityProjection: () => ({ status: 'ready', admitted: admission.admitted, fetchedAtMs: Date.now() }),
}));
import { backendApi } from '@/lib/api/backendApi';
import { routeCapabilities } from '@/tests/portal-navigation/screen-operations.mjs';
import ConfiguredSessionMark from '../ConfiguredSessionMark';
import { CommittedRegister } from './CommittedRegister';

const CORRECT = 'BP-ATTENDANCE-CORRECT-001';
const PROJECTION = 'BP-ATTENDANCE-PROJECTION-001';
const cohort = '11111111-1111-4111-8111-111111111111';
const learner = '22222222-2222-4222-8222-222222222222';
const sessionId = '55555555-5555-4555-8555-555555555555';
const correlation = 'corr-0000-1111';
const session = {
  id: sessionId, organization_id: 'school-1', cohort_id: cohort,
  session_date: '2026-12-22', configured_session_id: 'morning',
  policy_version_id: 'policy-1', roster_version: 2, status: 'committed', opened_at: '2026-12-22T08:00:00Z',
};
const record = {
  commit_id: '44444444-4444-4444-8444-444444444444', session_id: sessionId, intent_id: 'intent-1',
  effect_id: 'effect-1', base_roster_version: 2, policy_version_id: 'policy-1', entry_count: 37,
  status: 'committed', committed_at: '2026-12-22T08:05:00Z',
  marks: {
    paging_mode: 'LIVE_KEYSET',
    data: [{ learner_id: learner, committed_status: 'PRESENT', current_status: 'PRESENT', version_no: 1 }],
    meta: { limit: 50, hasMore: false, nextCursor: null },
  },
};
const page = <T,>(data: T[]) => ({ data, meta: { limit: 50, hasMore: false, nextCursor: null } });

let requests: InternalAxiosRequestConfig[];
let committed: () => unknown;

function refuse(config: InternalAxiosRequestConfig, status: number, code: string, message: string): never {
  throw new AxiosError(message, 'ERR_BAD_REQUEST', config, undefined, {
    data: { error: { code, message, correlation_id: correlation } },
    status, statusText: code, headers: { 'content-type': 'application/json' }, config,
  });
}

function answer(config: InternalAxiosRequestConfig): unknown {
  const url = config.url ?? '';
  if (url.endsWith('/commit')) return committed();
  if (url === '/attendance/markable-classes') return page([{ id: cohort }]);
  if (url === '/classes') {
    return { data: [{ id: cohort, name: 'Grade Four Blue' }], meta: { page: 1, limit: 100, total: 1, totalPages: 1 } };
  }
  if (url === '/attendance/policies/current') {
    return { id: 'policy-1', configuration: { sessions: [{ id: 'morning' }], statuses: ['PRESENT'] } };
  }
  if (url === '/attendance/configured-sessions') return session;
  if (url === `/attendance/configured-sessions/${sessionId}`) return session;
  if (url.endsWith('/roster')) return page([{ learner_id: learner, status: 'PRESENT' }]);
  throw new Error(`Unexpected request: ${url}`);
}

const reads = () => requests.filter((r) => r.url?.endsWith('/commit'));
const section = () => screen.getByRole('region', { name: 'Committed record' });

beforeEach(() => {
  requests = [];
  committed = () => record;
  admission.admitted = new Set([CORRECT]);
  window.localStorage.clear();
  window.sessionStorage.clear();
  backendApi.defaults.adapter = async (config) => {
    requests.push(config);
    return { data: answer(config), status: 200, statusText: 'OK', headers: {}, config };
  };
});
afterEach(() => vi.restoreAllMocks());

describe('J045 committed attendance record', () => {
  it('shows a named loading state while the record is read', () => {
    backendApi.defaults.adapter = () => new Promise(() => undefined);
    render(<CommittedRegister sessionId={sessionId} />);
    expect(screen.getByRole('progressbar', { name: 'Loading committed record' })).toBeInTheDocument();
  });

  it('shows when it was committed, the mark count and that no committer is published', async () => {
    render(<CommittedRegister sessionId={sessionId} />);
    await waitFor(() => expect(section()).toHaveTextContent('Marks committed: 37'));
    expect(section()).toHaveTextContent('Committed at: 22 Dec 2026, 11:05');
    expect(section()).toHaveTextContent('Committed by: not provided by this record');
  });

  it('adds no reopen or edit control and reads once beside the existing correction action', async () => {
    render(<CommittedRegister sessionId={sessionId} />);
    await screen.findByText('Marks committed: 37');
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Correct with reason']);
    expect(reads()).toHaveLength(1);
  });

  it('reads on the projection capability alone, which the route also accepts, and offers no correction', async () => {
    admission.admitted = new Set([PROJECTION]);
    render(<CommittedRegister sessionId={sessionId} />);
    expect(await screen.findByText('Marks committed: 37')).toBeInTheDocument();
    expect(reads()).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Correct with reason' })).toBeNull();
  });

  const accepted = routeCapabilities(resolve(process.cwd(), '../..'))('AttendanceCommitReadController_committed') ?? [];

  it('is compared with a route that accepts the two capabilities', () => {
    expect([...accepted].sort()).toEqual([CORRECT, PROJECTION]);
  });

  it.each(accepted)('reads under %s, as the backend route decorator accepts it', async (capability) => {
    admission.admitted = new Set([capability]);
    render(<CommittedRegister sessionId={sessionId} />);
    expect(await screen.findByText('Marks committed: 37')).toBeInTheDocument();
  });

  it('shows an empty state when no record is committed', async () => {
    committed = () => refuse(reads()[0], 404, 'ATTENDANCE_COMMIT_NOT_FOUND', 'This session has no committed register');
    render(<CommittedRegister sessionId={sessionId} />);
    expect(await screen.findByText('No committed record exists for this session.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows an empty state when the record holds no marks', async () => {
    committed = () => ({ ...record, entry_count: 0, marks: { ...record.marks, data: [] } });
    render(<CommittedRegister sessionId={sessionId} />);
    expect(await screen.findByText('The committed record holds no marks.')).toBeInTheDocument();
    expect(section()).toHaveTextContent('Marks committed: 0');
  });

  it('shows the server refusal with its reference and reads again from the keyboard', async () => {
    let failures = 1;
    committed = () => (failures-- > 0 ? refuse(reads()[0], 500, 'INTERNAL', 'The record read failed') : record);
    render(<CommittedRegister sessionId={sessionId} />);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not load. Try again.');
    expect(alert).toHaveTextContent('The record read failed');
    expect(alert).toHaveTextContent(`Reference: ${correlation}`);
    const user = userEvent.setup();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Read the committed record again' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(await screen.findByText('Marks committed: 37')).toBeInTheDocument();
    expect(reads()).toHaveLength(2);
  });

  it('says not available, without saying why, for a session outside the reader scope', async () => {
    committed = () => refuse(reads()[0], 404, 'ATTENDANCE_SESSION_NOT_FOUND', 'Session not found');
    render(<CommittedRegister sessionId={sessionId} />);
    expect(await screen.findByText('The committed record is not available to you.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Session not found')).toBeNull();
  });

  it('says not available and makes no call when the operation is not admitted', () => {
    admission.admitted = new Set();
    render(<CommittedRegister sessionId={sessionId} />);
    expect(section()).toHaveTextContent('The committed record is not available to you.');
    expect(requests).toEqual([]);
  });

  it('calls only the path the generated client publishes, with the session id and paging only', async () => {
    render(<CommittedRegister sessionId={sessionId} />);
    await screen.findByText('Marks committed: 37');
    const published = API_OPERATIONS.AttendanceCommitReadController_committed;
    expect(requests.map((r) => [r.method?.toUpperCase(), `/api/v1${r.url}`])).toEqual([
      [published.method, published.path.replace('{id}', sessionId)],
    ]);
    expect(requests[0].params).toEqual({ limit: 50, include_history: true });
    expect(requests[0].data).toBeUndefined();
    expect(JSON.stringify([requests[0].url, requests[0].params, requests[0].headers]))
      .not.toMatch(/tenant|organi[sz]ation|school/i);
  });

  it('puts nothing from the record in the log, the device storage or the URL', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((level) =>
      vi.spyOn(console, level));
    let href = '';
    function Where() {
      const location = useLocation();
      href = location.pathname + location.search;
      return null;
    }
    render(<MemoryRouter initialEntries={['/mark']}><Where /><CommittedRegister sessionId={sessionId} /></MemoryRouter>);
    await screen.findByText('Marks committed: 37');
    expect(spies.flatMap((spy) => spy.mock.calls)).toEqual([]);
    expect(window.localStorage.length + window.sessionStorage.length).toBe(0);
    expect(href).toBe('/mark');
  });

  it('appears on the session screen for a committed session, with headings in order', async () => {
    render(<MemoryRouter initialEntries={[`/?cohort=${cohort}`]}><ConfiguredSessionMark /></MemoryRouter>);
    fireEvent.mouseDown(await screen.findByRole('combobox', { name: 'Session' }));
    fireEvent.click(await screen.findByRole('option', { name: 'morning' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open session' }));
    await screen.findByText('Marks committed: 37');
    const headings = screen.getAllByRole('heading');
    const levels = headings.map((h) => Number(h.tagName.slice(1)));
    expect(levels).toEqual([1, 2, 3, 4]);
    expect(headings[2]).toHaveAccessibleName('Committed record');
    expect(reads()[0].url).toContain(sessionId);
  });
});

describe('J045 who committed the record', () => {
  const person = '99999999-9999-4999-8999-999999999999';
  const shown = async (committedBy?: { person_id: string; display_name: string | null }) => {
    committed = () => (committedBy ? { ...record, committed_by: committedBy } : record);
    render(<CommittedRegister sessionId={sessionId} />);
    await screen.findByText('Marks committed: 37');
    return section();
  };

  it('names the person the read returns', async () => {
    const region = await shown({ person_id: person, display_name: 'Amina Otieno' });
    expect(region).toHaveTextContent('Committed by: Amina Otieno');
    expect(region).not.toHaveTextContent(person);
    expect(region).not.toHaveTextContent('not provided by this record');
  });

  it('says not provided for a null name and never prints the person id', async () => {
    const region = await shown({ person_id: person, display_name: null });
    expect(region).toHaveTextContent('Committed by: not provided by this record');
    expect(region).not.toHaveTextContent(person);
    expect(region).not.toHaveTextContent('null');
  });

  it('says not provided when the read has no committed_by field', async () => {
    expect(await shown()).toHaveTextContent('Committed by: not provided by this record');
  });
});

describe('J045 each committed mark names its learner and carries its history', () => {
  const learnerB = '33333333-3333-4333-8333-333333333333';
  const version = (version_no: number, status: string) => ({ version_no, status, recorded_at: '2026-12-22T08:05:00Z' });
  const mark = (learner_id: string, ...statuses: string[]) => ({
    learner_id, committed_status: statuses[0], current_status: statuses[statuses.length - 1],
    version_no: statuses.length, versions: statuses.map((status, i) => version(i + 1, status)),
  });
  /** What the second learner's history holds now, as the server would answer. */
  let secondHistory: string[];
  let posts: unknown[];
  let failReread: boolean;

  beforeEach(() => {
    secondHistory = ['ABSENT'];
    posts = [];
    failReread = false;
    backendApi.defaults.adapter = async (config) => {
      requests.push(config);
      const reply = (data: unknown) => ({ data, status: 200, statusText: 'OK', headers: {}, config });
      const url = config.url ?? '';
      if (url.endsWith('/corrections')) {
        posts.push(JSON.parse(String(config.data)));
        secondHistory = [...secondHistory, 'EXCUSED'];
        return reply({ commit_id: record.commit_id, learner_id: learnerB, version_no: 2, status: 'EXCUSED' });
      }
      if (url.endsWith('/roster')) {
        return reply(page([{ learner_id: learner, status: 'PRESENT' }, { learner_id: learnerB, status: 'ABSENT' }]));
      }
      if (url.endsWith('/commit')) {
        if (failReread && posts.length > 0) refuse(config, 500, 'INTERNAL', 'The record read failed');
        return reply({ ...record, entry_count: 2, marks: { ...record.marks, data: [mark(learner, 'PRESENT'), mark(learnerB, ...secondHistory)] } });
      }
      return reply(answer(config));
    };
  });

  // An open dialog hides the page behind it from role queries, so these look through that.
  const recordSection = () => screen.getByRole('region', { name: 'Committed record', hidden: true });
  const items = () => within(recordSection()).getAllByRole('listitem', { hidden: true });

  async function openSession() {
    render(<MemoryRouter initialEntries={[`/?cohort=${cohort}`]}><ConfiguredSessionMark /></MemoryRouter>);
    fireEvent.mouseDown(await screen.findByRole('combobox', { name: 'Session' }));
    fireEvent.click(await screen.findByRole('option', { name: 'morning' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open session' }));
    await screen.findByText('Marks committed: 2');
  }

  async function correctSecond() {
    const user = userEvent.setup();
    await user.click(within(items()[1]).getByRole('button', { name: 'Correct with reason' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByRole('textbox', { name: /Reason for correction/ }), {
      target: { value: 'Note from the guardian' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save correction' }));
    await within(dialog).findByTestId('correction-committed');
    return dialog;
  }

  it('labels each committed mark as the session roster labels that learner', async () => {
    await openSession();
    const roster = screen.getByRole('list', { name: 'Session roster' });
    expect(within(roster).getByText('Learner 1 (22222222)')).toBeInTheDocument();
    expect(within(roster).getByText('Learner 2 (33333333)')).toBeInTheDocument();
    expect(items()[0]).toHaveTextContent('Learner 1 (22222222)');
    expect(items()[1]).toHaveTextContent('Learner 2 (33333333)');
    expect(section()).not.toHaveTextContent('Learner on this register');
  });

  it('names the learner in the correction dialog of that learner and posts that learner', async () => {
    await openSession();
    const dialog = await correctSecond();
    expect(dialog).toHaveAccessibleName('Correct attendance mark for Learner 2 (33333333)');
    expect(dialog).not.toHaveTextContent('Learner on this register');
    expect(posts).toEqual([expect.objectContaining({ learner_id: learnerB })]);
  });

  it('still tells the learners apart when no roster is given', async () => {
    render(<CommittedRegister sessionId={sessionId} />);
    await screen.findByText('Marks committed: 2');
    expect(items()[0]).toHaveTextContent('Learner (22222222)');
    expect(items()[1]).toHaveTextContent('Learner (33333333)');
    expect(section()).not.toHaveTextContent('Learner on this register');
  });

  it('shows each history inside the row of its own learner', async () => {
    await openSession();
    expect(items()[0]).toHaveTextContent('Mark history: PRESENT, version 1');
    expect(items()[1]).toHaveTextContent('Mark history: ABSENT, version 1');
    expect(items()[0]).not.toHaveTextContent('ABSENT');
  });

  it('reads the record again after a saved correction so the history has the new version', async () => {
    await openSession();
    const dialog = await correctSecond();
    await waitFor(() => expect(items()[1]).toHaveTextContent('Mark history: ABSENT, version 1 → EXCUSED, version 2'));
    expect(items()[1]).toHaveTextContent('Excused, version 2');
    expect(reads()).toHaveLength(2);
    // The same dialog is still on screen: the rows were not torn down by the second read.
    expect(within(dialog).getByTestId('correction-committed')).toBeInTheDocument();
  });

  it('keeps the rows and offers the read again when the second read fails', async () => {
    failReread = true;
    await openSession();
    await correctSecond();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    const alert = await within(recordSection()).findByRole('alert', { hidden: true });
    expect(alert).toHaveTextContent('Could not load. Try again.');
    expect(items()[1]).toHaveTextContent('Excused, version 2');
    failReread = false;
    fireEvent.click(screen.getByRole('button', { name: 'Read the committed record again', hidden: true }));
    await waitFor(() => expect(items()[1]).toHaveTextContent('ABSENT, version 1 → EXCUSED, version 2'));
    expect(within(recordSection()).queryByRole('alert', { hidden: true })).toBeNull();
  });

  it('shows a later version written elsewhere and corrects from it', async () => {
    await openSession();
    // Another person appended version 2 while this one was on screen; the read after this correction sees both.
    secondHistory = ['ABSENT', 'PRESENT'];
    await correctSecond();
    await waitFor(() => expect(items()[1]).toHaveTextContent('Excused, version 3'));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(within(items()[1]).getByRole('button', { name: 'Correct with reason' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('version 3');
  });
});
