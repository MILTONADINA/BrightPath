/**
 * US-06.8 — Record and reconcile a return (BP-BOARDING-RETURN-AC-001). The
 * expected return time is not an arrival: the arrival field starts empty, an
 * overdue learner is "overdue, not arrived" (unknown), and a duplicate capture
 * after a lost response reuses the same intent.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ReturnForm } from '@/components/boarding/transitions/ReturnForm';
import { isOverdueNotArrived } from '@/components/boarding/transitions/format';
import { leaveRow, lostResponse, ok, postCall, renderWithClient } from './transition-test-utils';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

beforeEach(() => {
  vi.clearAllMocks();
});

const overdue = leaveRow({
  status: 'departed',
  sign_out_time: '2026-03-25T08:05:00.000Z',
  leave_end: '2020-01-01T18:00:00.000Z',
});

describe('BPA-BOARDING D4 US-06.8', () => {
  it('BP-BOARDING-RETURN-AC-001: the arrival is never prefilled from the expected return', () => {
    renderWithClient(<ReturnForm leave={overdue} online />);
    expect(screen.getByLabelText(/Arrived at \(observed\)/)).toHaveValue('');
    expect(screen.getByTestId('expected-return')).toHaveTextContent('Expected return (not an arrival)');
  });

  it('BP-BOARDING-RETURN-AC-001: overdue with no arrival is shown as unknown, never absent', () => {
    renderWithClient(<ReturnForm leave={overdue} online />);
    expect(screen.getByTestId('overdue-notice')).toHaveTextContent(
      "Overdue, not arrived. Follow your school's procedure to confirm where the learner is.",
    );
    expect(screen.queryByText(/absent/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/at home/i)).not.toBeInTheDocument();
  });

  it('BP-BOARDING-RETURN-AC-001: overdue is derived only for departed leave with no recorded arrival', () => {
    const now = new Date('2026-03-28T00:00:00.000Z');
    const base = leaveRow({ leave_end: '2026-03-27T18:00:00.000Z' });
    expect(isOverdueNotArrived({ ...base, status: 'departed' }, now)).toBe(true);
    expect(isOverdueNotArrived({ ...base, status: 'approved' }, now)).toBe(false);
    expect(isOverdueNotArrived({ ...base, status: 'departed', sign_in_time: '2026-03-27T17:00:00Z' }, now)).toBe(false);
  });

  it('BP-BOARDING-RETURN-AC-001: a return is not submitted without an observed time', async () => {
    const user = userEvent.setup();
    renderWithClient(<ReturnForm leave={overdue} online />);
    await user.click(screen.getByRole('button', { name: 'Record return' }));
    expect(api.post).not.toHaveBeenCalled();
    expect(screen.getByText('Enter the time the learner actually arrived')).toBeInTheDocument();
  });

  it('BP-BOARDING-RETURN-AC-001: a duplicate capture after a lost response reuses the same intent', async () => {
    api.post.mockRejectedValueOnce(lostResponse()).mockResolvedValueOnce(ok({ id: overdue.id }));
    const user = userEvent.setup();
    renderWithClient(<ReturnForm leave={overdue} online />);
    fireEvent.change(screen.getByLabelText(/Arrived at \(observed\)/), { target: { value: '2026-03-27T17:40' } });
    await user.click(screen.getByRole('button', { name: 'Record return' }));
    await user.click(await screen.findByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    const first = postCall(api.post, 0);
    const second = postCall(api.post, 1);
    expect(first.path).toBe('/boarding/returns');
    expect(second.body.intent_id).toBe(first.body.intent_id);
    expect(second.key).toBe(first.key);
    expect(second.body.arrived_at).toBe(first.body.arrived_at);
    expect(first.body.arrived_at).not.toBe(overdue.leave_end);
    expect(await screen.findByText(/Return is recorded/)).toBeInTheDocument();
  });
});
