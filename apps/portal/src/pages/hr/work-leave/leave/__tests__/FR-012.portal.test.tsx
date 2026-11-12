import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

// FR-012 (BP-EMPLOYMENT-LEAVE-001): concurrent requests, cancellation and
// partial approval reconcile to one state and an exact ledger balance; errors
// are told apart by code, never by HTTP status. Written, not yet run.

const { get, post, online } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), online: { value: true } }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

import { classifyLeaveError, listLeaveRequests } from '@/lib/api/work-leave/leave';
import MyLeavePage from '../MyLeavePage';
import ManagerLeaveQueuePage from '../ManagerLeaveQueuePage';

const STAFF = '22222222-2222-4222-8222-222222222222';
const REQ = '33333333-3333-4333-8333-333333333333';

function coded(status: number, code: string) {
  return Object.assign(new Error(code), { response: { status, data: { error: { code, message: 'x' } } } });
}

function row(over: Record<string, unknown> = {}) {
  return { id: REQ, staff_id: STAFF, category: 'ANNUAL', start_date: '2026-04-06', end_date: '2026-04-06', state: 'REQUESTED', days: '1', version: 1, ...over };
}

function routeGet(lists: unknown[], balances: unknown[] = []) {
  get.mockImplementation((url: string) => {
    if (url === '/staff/leave/versioned-requests') {
      const next = lists.length > 1 ? lists.shift() : lists[0];
      return next instanceof Error ? Promise.reject(next) : Promise.resolve({ data: next });
    }
    if (url.startsWith('/staff/leave/ledger-balance/')) {
      const next = balances.length > 1 ? balances.shift() : balances[0];
      return Promise.resolve({ data: next });
    }
    return Promise.reject(coded(404, 'RELEASE.OPERATION.DISABLED'));
  });
}

async function openDecision() {
  fireEvent.click(await screen.findByRole('button', { name: /decide leave/i }));
  fireEvent.change(screen.getByLabelText(/^reason/i), { target: { value: 'ok' } });
  fireEvent.click(screen.getByRole('button', { name: /record decision/i }));
}

describe('FR-012 one effective state and an exact balance', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    online.value = true;
  });

  it('classifies by code only: the same 409 status maps to different outcomes', () => {
    expect(classifyLeaveError(coded(409, 'WORK_LEAVE.VERSION.STALE'))).toBe('stale');
    expect(classifyLeaveError(coded(409, 'WORK_LEAVE.BALANCE.INSUFFICIENT'))).toBe('insufficient_balance');
    expect(classifyLeaveError(coded(409, 'WORK_LEAVE.DECISION.EXISTS'))).toBe('already_decided');
    expect(classifyLeaveError(coded(404, 'RELEASE.OPERATION.DISABLED'))).toBe('disabled');
    expect(classifyLeaveError(coded(404, 'WORK_LEAVE.NOT_FOUND'))).toBe('not_found');
    expect(classifyLeaveError(coded(503, 'RELEASE_AUTHORITY_UNAVAILABLE'))).toBe('disabled');
    expect(classifyLeaveError(new Error('Network Error'))).toBe('indeterminate');
  });

  it('keyset pages never ask for more than 100 rows', async () => {
    get.mockResolvedValue({ data: { items: [], next_cursor: null } });
    await listLeaveRequests('managed', { limit: 5000, cursor: 'abc' });
    expect(get).toHaveBeenCalledWith('/staff/leave/versioned-requests', { params: { scope: 'managed', limit: 100, cursor: 'abc' } });
  });

  it('shows the exact ledger balance as the server sent it', async () => {
    routeGet([{ items: [row()], next_cursor: null }], [{ staff_id: STAFF, balances: [{ leave_type_code: 'SCHOOL_ANNUAL', days: '1.50' }] }]);
    render(<MyLeavePage />);
    expect(await screen.findByTestId('balance-SCHOOL_ANNUAL')).toHaveTextContent('1.50');
    expect(screen.getByText(/another request is being decided/i)).toBeInTheDocument();
  });

  it('an insufficient-balance refusal shows the refreshed balance (conflict state)', async () => {
    routeGet(
      [{ items: [row()], next_cursor: null }],
      [{ staff_id: STAFF, balances: [{ leave_type_code: 'SCHOOL_ANNUAL', days: '0.00' }] }],
    );
    post.mockRejectedValue(coded(409, 'WORK_LEAVE.BALANCE.INSUFFICIENT'));
    render(<ManagerLeaveQueuePage />);
    await openDecision();
    expect(await screen.findByText(/not enough leave balance/i)).toBeInTheDocument();
    expect(await screen.findByTestId('balance-SCHOOL_ANNUAL')).toHaveTextContent('0.00');
  });

  it('a stale version shows a refresh prompt that re-reads the queue', async () => {
    routeGet([{ items: [row()], next_cursor: null }, { items: [row({ state: 'APPROVED', version: 2 })], next_cursor: null }]);
    post.mockRejectedValue(coded(409, 'WORK_LEAVE.VERSION.STALE'));
    render(<ManagerLeaveQueuePage />);
    await openDecision();
    const refresh = await screen.findByRole('button', { name: /^refresh$/i });
    const before = get.mock.calls.length;
    fireEvent.click(refresh);
    await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(before));
    expect(await screen.findByText('Approved')).toBeInTheDocument();
  });

  it('an indeterminate cancel keeps the same intent on retry, so a retry cannot double-refund', async () => {
    routeGet([{ items: [row({ state: 'APPROVED', version: 2 })], next_cursor: null }], [{ staff_id: STAFF, balances: [] }]);
    post.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValueOnce({ data: row({ state: 'CANCELLED' }) });
    render(<MyLeavePage />);
    const cancel = await screen.findByRole('button', { name: /cancel leave/i });
    fireEvent.click(cancel);
    expect(await screen.findByText(/outcome not confirmed/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /cancel leave/i }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    const first = post.mock.calls[0][1];
    const second = post.mock.calls[1][1];
    expect(post.mock.calls[0][0]).toBe(`/staff/leave/versioned-requests/${REQ}/cancel`);
    expect(first).toEqual({ intent_id: first.intent_id, expected_version: 2 });
    expect(second.intent_id).toBe(first.intent_id);
    expect(post.mock.calls[1][2].headers['Idempotency-Key']).toBe(first.intent_id);
  });

  it('without a server version, cancel and decide stay disabled instead of guessing one', async () => {
    routeGet([{ items: [row({ version: undefined })], next_cursor: null }], [{ staff_id: STAFF, balances: [] }]);
    render(<ManagerLeaveQueuePage />);
    expect(await screen.findByRole('button', { name: /decide leave/i })).toBeDisabled();
    expect(screen.getByText(/decisions on this request are not available yet/i)).toBeInTheDocument();
  });

  it('a load error is shown as an error, not as an empty list', async () => {
    routeGet([coded(500, 'INTERNAL_SERVER_ERROR')]);
    render(<MyLeavePage />);
    expect(await screen.findByText(/leave could not be loaded/i)).toBeInTheDocument();
    expect(screen.queryByText(/you have no leave requests yet/i)).not.toBeInTheDocument();
  });

  it('an empty list says so', async () => {
    routeGet([{ items: [], next_cursor: null }]);
    render(<MyLeavePage />);
    expect(await screen.findByText(/you have no leave requests yet/i)).toBeInTheDocument();
  });
});
