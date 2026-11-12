import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

// US-43.7 (AC BP-EMPLOYMENT-LEAVE-AC-001): leave races leave one state and an
// exact balance; ordinary managers see category and dates only; confidential
// evidence is offered only to the designated decider and its read is
// confirmed; an outage or disabled release keeps the manual emergency
// procedure visible. Written, not yet run.

const { get, post, online } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), online: { value: true } }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

import ManagerLeaveQueuePage from '../ManagerLeaveQueuePage';
import MyLeavePage from '../MyLeavePage';

const STAFF = '44444444-4444-4444-8444-444444444444';
const REQ_A = '55555555-5555-4555-8555-555555555555';
const REQ_B = '66666666-6666-4666-8666-666666666666';

function coded(status: number, code: string) {
  return Object.assign(new Error(code), { response: { status, data: { error: { code, message: 'x' } } } });
}

function managed(items: unknown[]) {
  get.mockImplementation((url: string) => {
    if (url === '/staff/leave/versioned-requests') return Promise.resolve({ data: { items, next_cursor: null } });
    if (url.endsWith('/evidence')) {
      return Promise.resolve({ data: { leave_request_id: REQ_A, evidence: [{ category: 'BEREAVEMENT', evidence_ref: 'HR-PAPER-7', created_at: '2026-04-01T08:00:00Z' }] } });
    }
    return Promise.resolve({ data: { staff_id: STAFF, balances: [] } });
  });
}

const base = { staff_id: STAFF, start_date: '2026-04-06', end_date: '2026-04-06', days: '1', version: 1 };

describe('US-43.7 leave confidentiality, one state and the emergency procedure', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    online.value = true;
  });

  it('the manager queue shows category and dates only, even if a reason or type code leaks into the payload', async () => {
    managed([{ ...base, id: REQ_A, category: 'FAMILY', state: 'REQUESTED', reason: 'Funeral of my father', leave_type_code: 'SCHOOL_BEREAVEMENT' }]);
    render(<ManagerLeaveQueuePage />);
    expect(await screen.findByText(/FAMILY: 2026-04-06 to 2026-04-06/)).toBeInTheDocument();
    expect(screen.queryByText(/funeral/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/SCHOOL_BEREAVEMENT/)).not.toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/staff/leave/versioned-requests', { params: { scope: 'managed', limit: 25 } });
  });

  it('"View confidential evidence" appears only for the designated decider and reads only after confirmation', async () => {
    managed([
      { ...base, id: REQ_A, category: 'FAMILY', state: 'REQUESTED', viewer_is_designated_decider: true },
      { ...base, id: REQ_B, category: 'ANNUAL', state: 'REQUESTED' },
    ]);
    render(<ManagerLeaveQueuePage />);
    const buttons = await screen.findAllByRole('button', { name: /view confidential evidence/i });
    expect(buttons).toHaveLength(1);
    fireEvent.click(buttons[0]);
    expect(screen.getByText(/your access is recorded/i)).toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => String(url).endsWith('/evidence'))).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: /^view evidence$/i }));
    expect(await screen.findByText('HR-PAPER-7')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(`/staff/leave/versioned-requests/${REQ_A}/evidence`);
  });

  it('a conflict-flagged decider sees a banner and cannot decide', async () => {
    managed([{ ...base, id: REQ_A, category: 'ANNUAL', state: 'REQUESTED', decider_conflicted: true }]);
    render(<ManagerLeaveQueuePage />);
    expect(await screen.findByText(/recorded conflict of interest/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /decide leave/i })).toBeDisabled();
  });

  it('a conflict refusal from the server flags the row even when the list did not', async () => {
    managed([{ ...base, id: REQ_A, category: 'ANNUAL', state: 'REQUESTED' }]);
    post.mockRejectedValue(coded(409, 'WORK_LEAVE.CONFLICT_OF_INTEREST'));
    render(<ManagerLeaveQueuePage />);
    fireEvent.click(await screen.findByRole('button', { name: /decide leave/i }));
    fireEvent.change(screen.getByLabelText(/^reason/i), { target: { value: 'ok' } });
    fireEvent.click(screen.getByRole('button', { name: /record decision/i }));
    expect(await screen.findByText(/recorded conflict of interest/i)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: /decide leave/i })).toBeDisabled());
  });

  it('racing decisions: the loser sees one effective state after refresh, never two', async () => {
    let calls = 0;
    get.mockImplementation((url: string) => {
      if (url !== '/staff/leave/versioned-requests') return Promise.resolve({ data: { staff_id: STAFF, balances: [] } });
      calls += 1;
      const state = calls === 1 ? 'REQUESTED' : 'APPROVED';
      return Promise.resolve({ data: { items: [{ ...base, id: REQ_A, category: 'ANNUAL', state, version: calls }], next_cursor: null } });
    });
    post.mockRejectedValue(coded(409, 'WORK_LEAVE.DECISION.EXISTS'));
    render(<ManagerLeaveQueuePage />);
    fireEvent.click(await screen.findByRole('button', { name: /decide leave/i }));
    fireEvent.change(screen.getByLabelText(/^reason/i), { target: { value: 'ok' } });
    fireEvent.click(screen.getByRole('button', { name: /record decision/i }));
    fireEvent.click(await screen.findByRole('button', { name: /^refresh$/i }));
    expect(await screen.findByText('Approved')).toBeInTheDocument();
    expect(screen.queryByText('Requested')).not.toBeInTheDocument();
  });

  it('a disabled or unavailable release keeps the manual emergency procedure visible', async () => {
    get.mockRejectedValue(coded(503, 'RELEASE_AUTHORITY_UNAVAILABLE'));
    render(<MyLeavePage />);
    expect(await screen.findByText(/leave is not available/i)).toBeInTheDocument();
    expect(screen.getByText(/paper emergency leave procedure/i)).toBeInTheDocument();
  });

  it('offline: connected-only, nothing is requested or stored, and the emergency procedure is shown', () => {
    online.value = false;
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    render(<MyLeavePage />);
    expect(screen.getByText(/you are offline/i)).toBeInTheDocument();
    expect(screen.getByText(/nothing is saved on this device/i)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
    setItem.mockRestore();
  });
});
