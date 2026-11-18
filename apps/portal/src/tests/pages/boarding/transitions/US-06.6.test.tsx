/**
 * US-06.6 — Record a departure as its own custody transition
 * (BP-BOARDING-DEPART-AC-001). Approved leave is not a departure; a lost
 * response shows "not confirmed" and the retry reuses the same intent.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CustodyTransitionsPage from '@/pages/boarding/CustodyTransitionsPage';
import { apiError, leaveRow, lostResponse, ok, page, postCall, renderWithClient } from './transition-test-utils';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const online = vi.hoisted(() => ({ value: true }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

const approved = leaveRow({ status: 'approved', approved_at: '2026-03-24T10:00:00.000Z' });

beforeEach(() => {
  vi.clearAllMocks();
  online.value = true;
  api.get.mockImplementation((path: string) => {
    if (path === '/boarding/leave-requests') return Promise.resolve(page([approved]));
    if (path === '/boarding/return-discrepancies') return Promise.resolve(ok({ success: true, data: [] }));
    return Promise.reject(apiError(404, 'NOT_FOUND'));
  });
});

async function openApproved() {
  const user = userEvent.setup();
  renderWithClient(<CustodyTransitionsPage />);
  expect(await screen.findByText('Approved, not departed', { selector: '.MuiChip-label' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Open' }));
  return user;
}

async function fillDeparture(user: ReturnType<typeof userEvent.setup>) {
  fireEvent.change(screen.getByLabelText(/Departed at \(observed\)/), { target: { value: '2026-03-25T08:05' } });
  await user.type(screen.getByLabelText(/Received by \(name\)/), 'Grace Achieng');
  await user.type(screen.getByLabelText(/Relationship to the learner/), 'mother');
}

describe('BPA-BOARDING D4 US-06.6', () => {
  it('BP-BOARDING-DEPART-AC-001: approved leave is shown as not departed and the departure time starts empty', async () => {
    await openApproved();
    expect(screen.getAllByText(/The learner has not been recorded as departed/).length).toBeGreaterThan(0);
    expect(screen.getByLabelText(/Departed at \(observed\)/)).toHaveValue('');
    expect(api.post).not.toHaveBeenCalled();
  });

  it('BP-BOARDING-DEPART-AC-001: a lost response is not confirmed and the retry reuses the same intent', async () => {
    api.post.mockRejectedValueOnce(lostResponse()).mockResolvedValueOnce(ok({ id: 'dep-1' }));
    const user = await openApproved();
    await fillDeparture(user);
    await user.click(screen.getByRole('button', { name: 'Record departure' }));

    expect(await screen.findByTestId('attempt-not-confirmed')).toBeInTheDocument();
    // Inputs are frozen so the retry cannot change the payload.
    expect(screen.getByLabelText(/Received by \(name\)/)).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    const first = postCall(api.post, 0);
    const second = postCall(api.post, 1);
    expect(first.path).toBe('/boarding/departures');
    expect(second.body).toEqual(first.body);
    expect(second.body.intent_id).toBe(first.body.intent_id);
    expect(second.key).toBe(first.key);
    expect(await screen.findByText('Departure is recorded.')).toBeInTheDocument();
  });

  it('BP-BOARDING-DEPART-AC-001: an out-of-order departure is refused with guidance, not retried', async () => {
    api.post.mockRejectedValue(apiError(409, 'TRANSITION_OUT_OF_ORDER'));
    const user = await openApproved();
    await fillDeparture(user);
    await user.click(screen.getByRole('button', { name: 'Record departure' }));
    expect(await screen.findByText(/This step is out of order for this leave. Both records are kept/)).toBeInTheDocument();
    expect(screen.getByText('Support reference: TRANSITION_OUT_OF_ORDER')).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it('BP-BOARDING-DEPART-AC-001: offline, nothing is sent or queued', async () => {
    online.value = false;
    const user = await openApproved();
    expect(screen.getByTestId('boarding-offline')).toHaveTextContent(
      "You're offline. Nothing was saved. Reconnect and try again.",
    );
    await fillDeparture(user);
    expect(screen.getByRole('button', { name: 'Record departure' })).toBeDisabled();
    expect(api.post).not.toHaveBeenCalled();
  });
});
