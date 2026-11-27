/**
 * FR-005 (BP-BOARDING-LEAVE-APPROVE-001) — appeal and correction keep the
 * original decision, require a reason and the current base_version, and a
 * conflicted reviewer is refused.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LeaveReviewPanel } from '@/components/boarding/transitions/LeaveReviewPanel';
import { reviewLeaveDecision } from '@/lib/api/boarding/leave-decisions';
import { apiError, leaveRow, ok, postCall, renderWithClient } from './transition-test-utils';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

beforeEach(() => {
  vi.clearAllMocks();
});

const rejected = leaveRow({ status: 'rejected', rejection_reason: 'No guardian consent', decision_version: 2 });

describe('BPA-BOARDING D4 FR-005', () => {
  it('BP-BOARDING-LEAVE-APPROVE-AC-001: an appeal sends reason and base_version and keeps the original decision on screen', async () => {
    api.post.mockResolvedValue(ok(leaveRow({ status: 'pending' })));
    const user = userEvent.setup();
    renderWithClient(<LeaveReviewPanel leave={rejected} online />);

    expect(screen.getByTestId('original-decision')).toHaveTextContent('No guardian consent');
    await user.click(screen.getByRole('radio', { name: 'Appeal the rejection' }));
    await user.click(screen.getByRole('button', { name: 'Record review' }));
    expect(api.post).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Reason for the review/), 'Consent letter now received');
    await user.click(screen.getByRole('button', { name: 'Record review' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const call = postCall(api.post, 0);
    expect(call.path).toBe(`/boarding/leave-decisions/${rejected.id}/appeal`);
    expect(call.body).toEqual({
      reason: 'Consent letter now received',
      base_version: 2,
      intent_id: expect.any(String),
    });
    expect(call.key).toEqual(expect.any(String));
    expect(await screen.findByText(/the earlier decision is kept/)).toBeInTheDocument();
    expect(screen.getByTestId('original-decision')).toHaveTextContent('No guardian consent');
  });

  it('BP-BOARDING-LEAVE-APPROVE-AC-001: the original decider is refused as a conflicted reviewer', async () => {
    api.post.mockRejectedValue(apiError(403, 'CONFLICTED_REVIEWER'));
    const user = userEvent.setup();
    renderWithClient(<LeaveReviewPanel leave={rejected} online />);
    await user.click(screen.getByRole('radio', { name: 'Correct the decision' }));
    await user.type(screen.getByLabelText(/Reason for the review/), 'Wrong learner');
    await user.click(screen.getByRole('button', { name: 'Record review' }));
    expect(
      await screen.findByText(/You made the original decision, so you can't decide this appeal or correction/),
    ).toBeInTheDocument();
    expect(postCall(api.post, 0).path).toBe(`/boarding/leave-decisions/${rejected.id}/correction`);
  });

  it('BP-BOARDING-LEAVE-APPROVE-AC-001: a stale version asks for a reload', async () => {
    api.post.mockRejectedValue(apiError(409, 'STALE_VERSION'));
    const user = userEvent.setup();
    renderWithClient(<LeaveReviewPanel leave={rejected} online />);
    await user.click(screen.getByRole('radio', { name: 'Appeal the rejection' }));
    await user.type(screen.getByLabelText(/Reason for the review/), 'Appeal');
    await user.click(screen.getByRole('button', { name: 'Record review' }));
    expect(await screen.findByText('This changed since you opened it. Reload and review it again.')).toBeInTheDocument();
  });

  it('BP-BOARDING-LEAVE-APPROVE-AC-001: without a known decision version the review stays disabled', () => {
    renderWithClient(<LeaveReviewPanel leave={leaveRow({ status: 'approved' })} online />);
    expect(screen.getByTestId('review-version-missing')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Record review' })).not.toBeInTheDocument();
  });

  it('BP-BOARDING-LEAVE-APPROVE-AC-001: only a rejected leave can be appealed', () => {
    renderWithClient(<LeaveReviewPanel leave={leaveRow({ status: 'approved', decision_version: 1 })} online />);
    expect(screen.queryByRole('radio', { name: 'Appeal the rejection' })).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Correct the decision' })).toBeInTheDocument();
  });

  it('BP-BOARDING-LEAVE-APPROVE-AC-001: the API layer sends exactly the DTO fields', async () => {
    api.post.mockResolvedValue(ok({}));
    await reviewLeaveDecision('id-1', 'correction', { reason: 'r', baseVersion: 3 }, {
      intentId: 'intent-1',
      idempotencyKey: 'key-1',
    });
    expect(api.post).toHaveBeenCalledWith(
      '/boarding/leave-decisions/id-1/correction',
      { reason: 'r', base_version: 3, intent_id: 'intent-1' },
      { headers: { 'Idempotency-Key': 'key-1' } },
    );
  });
});
