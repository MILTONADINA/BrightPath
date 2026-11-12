/**
 * US-06.5 — Approve or reject a leave request (BP-BOARDING-LEAVE-APPROVE-AC-001).
 * A request grants nothing; the decision is made against the current custody
 * snapshot with a reason; CUSTODY_CHANGED forces a fresh review.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LeaveDecisionPage from '@/pages/boarding/LeaveDecisionPage';
import {
  SNAPSHOT_A,
  SNAPSHOT_B,
  apiError,
  leaveRow,
  ok,
  page,
  postCall,
  renderWithClient,
} from './transition-test-utils';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const online = vi.hoisted(() => ({ value: true }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

let snapshot = SNAPSHOT_A;

beforeEach(() => {
  vi.clearAllMocks();
  online.value = true;
  snapshot = SNAPSHOT_A;
  api.get.mockImplementation((path: string) => {
    if (path.endsWith('/custody-snapshot')) return Promise.resolve(ok(snapshot));
    if (path === '/boarding/leave-requests') return Promise.resolve(page([leaveRow()]));
    return Promise.reject(apiError(404, 'NOT_FOUND'));
  });
});

async function openPendingLeave() {
  const user = userEvent.setup();
  renderWithClient(<LeaveDecisionPage />);
  await user.click(await screen.findByRole('button', { name: 'Open' }));
  await screen.findByTestId('custody-snapshot');
  return user;
}

describe('BPA-BOARDING D4 US-06.5', () => {
  it('BP-BOARDING-LEAVE-APPROVE-AC-001: approval needs a reason and a custody review, and does not mean departed', async () => {
    api.post.mockResolvedValue(ok(leaveRow({ status: 'approved' })));
    const user = await openPendingLeave();

    await user.click(screen.getByRole('radio', { name: 'Approve' }));
    await user.click(screen.getByRole('button', { name: 'Record decision' }));
    expect(api.post).not.toHaveBeenCalled();
    expect(screen.getByText('A reason is required')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Reason for the decision/), 'Guardian confirmed in person');
    await user.click(screen.getByRole('checkbox', { name: /I reviewed the current custody details/ }));
    await user.click(screen.getByRole('button', { name: 'Record decision' }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const call = postCall(api.post, 0);
    expect(call.path).toBe(`/boarding/leave-requests/${leaveRow().id}/decision`);
    expect(call.body).toMatchObject({
      decision: 'APPROVE',
      reason: 'Guardian confirmed in person',
      custody_snapshot_ref: SNAPSHOT_A.custody_snapshot_ref,
    });
    expect(call.body.intent_id).toEqual(expect.any(String));
    expect(call.key).toEqual(expect.any(String));
    expect(
      await screen.findByText('Leave is approved. The learner has not been recorded as departed.'),
    ).toBeInTheDocument();
  });

  it('BP-BOARDING-LEAVE-APPROVE-AC-001: changed custody shows the banner and forces a fresh review on the new snapshot', async () => {
    api.post.mockRejectedValueOnce(apiError(409, 'CUSTODY_CHANGED'));
    const user = await openPendingLeave();

    await user.click(screen.getByRole('radio', { name: 'Reject' }));
    await user.type(screen.getByLabelText(/Reason for the decision/), 'Custody unclear');
    const review = screen.getByRole('checkbox', { name: /I reviewed the current custody details/ });
    await user.click(review);
    snapshot = SNAPSHOT_B;
    await user.click(screen.getByRole('button', { name: 'Record decision' }));

    expect(await screen.findByTestId('custody-changed-banner')).toHaveTextContent(
      'Custody details changed since this request. Review it again before deciding.',
    );
    await waitFor(() => expect(screen.getByText('Guardians linked: 2')).toBeInTheDocument());
    expect(screen.getByRole('checkbox', { name: /I reviewed the current custody details/ })).not.toBeChecked();

    // Re-submitting without re-confirming the review sends nothing.
    await user.click(screen.getByRole('button', { name: 'Record decision' }));
    expect(api.post).toHaveBeenCalledTimes(1);

    api.post.mockResolvedValueOnce(ok(leaveRow({ status: 'rejected' })));
    await user.click(screen.getByRole('checkbox', { name: /I reviewed the current custody details/ }));
    await user.click(screen.getByRole('button', { name: 'Record decision' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    const first = postCall(api.post, 0);
    const second = postCall(api.post, 1);
    expect(second.body.custody_snapshot_ref).toBe(SNAPSHOT_B.custody_snapshot_ref);
    // A definitive refusal ends the attempt: the new decision is a new intent.
    expect(second.body.intent_id).not.toBe(first.body.intent_id);
    expect(second.key).not.toBe(first.key);
  });

  it('BP-BOARDING-LEAVE-APPROVE-AC-001: recording a request says it grants no leave', async () => {
    api.post.mockResolvedValue(ok(leaveRow()));
    const user = userEvent.setup();
    renderWithClient(<LeaveDecisionPage />);
    await user.click(await screen.findByRole('button', { name: 'Record a leave request' }));
    const form = screen.getByRole('form', { name: 'Record a leave request' });
    await user.type(within(form).getByLabelText(/Learner ID/), leaveRow().student_id);
    fireEvent.change(within(form).getByLabelText(/Requested leave start/), { target: { value: '2026-03-25T08:00' } });
    fireEvent.change(within(form).getByLabelText(/Requested leave end/), { target: { value: '2026-03-27T18:00' } });
    await user.type(within(form).getByLabelText(/^Reason/), 'Family event');
    await user.click(within(form).getByRole('button', { name: 'Record request' }));

    expect(
      await screen.findByText('The request is recorded. It grants no leave until an approver decides.'),
    ).toBeInTheDocument();
    const call = postCall(api.post, 0);
    expect(call.path).toBe('/boarding/leave-requests');
    expect(call.body).not.toHaveProperty('status');
    expect(call.body).not.toHaveProperty('intent_id');
    expect(call.key).toEqual(expect.any(String));
  });

  it('BP-BOARDING-LEAVE-APPROVE-AC-001: a denied list shows the single denied state', async () => {
    api.get.mockRejectedValue(apiError(403, 'FORBIDDEN'));
    renderWithClient(<LeaveDecisionPage />);
    expect(await screen.findByTestId('boarding-denied')).toBeInTheDocument();
  });
});
