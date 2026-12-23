/**
 * Audit item J045: the attendance session screen shows the committed record of a
 * session through the published read, read-only (feature-31 Screen Requirements).
 */
import { API_OPERATIONS } from '@brightpath/shared/api';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';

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
}));
import { backendApi } from '@/lib/api/backendApi';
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

  it('makes no call on the projection capability alone: the catalogue does not bind the read to it', () => {
    admission.admitted = new Set([PROJECTION]);
    render(<CommittedRegister sessionId={sessionId} />);
    expect(section()).toHaveTextContent('The committed record is not available to you.');
    expect(requests).toEqual([]);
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
