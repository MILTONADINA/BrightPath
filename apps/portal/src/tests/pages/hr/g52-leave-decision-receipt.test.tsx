/**
 * G5.2 / INV-VERIFY-191 (leave decisions and requests, BP-EMPLOYMENT-LEAVE):
 * every leave save runs through `useLeaveAction`. Driven here through the
 * manager's decision dialog: no decided state before the 2xx; no answer, an
 * abort, a 408 or any 5xx without a known code is "We could not confirm
 * whether this was saved", the dialog stays open and "Try again" replays the
 * same intent id and Idempotency-Key; a coded 409 is a refusal and the next
 * decision is a new intent. Real page, dialog, hook and API client; only the
 * HTTP client and the connection state are mocked.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

import ManagerLeaveQueuePage from '@/pages/hr/work-leave/leave/ManagerLeaveQueuePage';

const REQ = '55555555-5555-4555-8555-555555555555';
const ROW = { id: REQ, staff_id: 'staff-1', start_date: '2026-04-06', end_date: '2026-04-06', days: '1', version: 1,
  category: 'ANNUAL', state: 'REQUESTED' };
const DECIDED = { data: { id: 'd-1', leave_request_id: REQ, outcome: 'APPROVED', replayed: false } };
const UNKNOWN = /We could not confirm whether this was saved/;
const REFUSED = /something went wrong|already has a decision|not possible/i;

const answered = (status: number, data: unknown) => Object.assign(new Error('answered'), { response: { status, data } });
const keyOf = (n: number) => (post.mock.calls[n][2] as { headers: Record<string, string> }).headers['Idempotency-Key'];

async function decide() {
  render(<ManagerLeaveQueuePage />);
  fireEvent.click(await screen.findByRole('button', { name: /decide leave/i }));
  fireEvent.change(screen.getByLabelText(/^reason/i), { target: { value: 'Cover arranged' } });
  fireEvent.click(screen.getByRole('button', { name: /record decision/i }));
}

describe('G5.2 leave decisions: decided only with the server receipt', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    get.mockImplementation((url: string) => Promise.resolve(url === '/staff/leave/requests'
      ? { data: { items: [ROW], next_cursor: null } } : { data: { staff_id: 'staff-1', balances: [] } }));
  });

  it('shows no decided state while the decision awaits its 2xx, then closes on the receipt', async () => {
    let resolve: (value: unknown) => void = () => undefined;
    post.mockReturnValueOnce(new Promise((r) => { resolve = r; }));
    await decide();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByText(UNKNOWN)).not.toBeInTheDocument();
    await act(async () => { resolve(DECIDED); });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it.each([
    ['a network error (no answer)', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
    ['an aborted request', Object.assign(new Error('canceled'), { code: 'ECONNABORTED' })],
    ['a 408 request timeout', answered(408, { error: { code: 'REQUEST_TIMEOUT' } })],
    ['a coded 500', answered(500, { error: { code: 'INTERNAL_ERROR' } })],
    ['a bare 502 from the gateway', answered(502, '<html>')],
    ['a 503 with no known code', answered(503, { error: { code: 'SERVICE_UNAVAILABLE' } })],
    ['a 504 gateway timeout', answered(504, '')],
  ])('%s after a decision is "not confirmed", never a refusal, and Try again reuses the intent', async (_l, failure) => {
    post.mockRejectedValueOnce(failure).mockResolvedValueOnce(DECIDED);
    await decide();
    expect(await screen.findByText(UNKNOWN)).toBeInTheDocument();
    expect(screen.queryByText(REFUSED)).not.toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[1][1].intent_id).toBe(post.mock.calls[0][1].intent_id);
    expect(keyOf(1)).toBe(keyOf(0));
  });

  it('a coded 409 is a refusal, and the next decision goes out under a new intent', async () => {
    post.mockRejectedValueOnce(answered(409, { error: { code: 'WORK_LEAVE.DECISION.EXISTS' } }))
      .mockResolvedValueOnce(DECIDED);
    await decide();
    await waitFor(() => expect(document.body.textContent).toMatch(/already has a decision/i));
    expect(screen.queryByText(UNKNOWN)).not.toBeInTheDocument();
    get.mockImplementation((url: string) => Promise.resolve(url === '/staff/leave/requests'
      ? { data: { items: [{ ...ROW, version: 2 }], next_cursor: null } } : { data: { staff_id: 'staff-1', balances: [] } }));
    fireEvent.click(await screen.findByRole('button', { name: /^refresh$/i }));
    await waitFor(() => expect(screen.getByRole('button', { name: /decide leave/i })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: /decide leave/i }));
    fireEvent.change(screen.getByLabelText(/^reason/i), { target: { value: 'Cover arranged' } });
    fireEvent.click(screen.getByRole('button', { name: /record decision/i }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(keyOf(1)).not.toBe(keyOf(0));
  });
});
