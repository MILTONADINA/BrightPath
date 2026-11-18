/**
 * FR-007 (BP-BOARDING-HANDOVER-001) — handover goes only to an explicit,
 * currently authorized recipient; the recorder cannot be the recipient, and
 * a disputed recipient is never handed over automatically.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HandoverForm } from '@/components/boarding/transitions/HandoverForm';
import { recordHandover } from '@/lib/api/boarding/transitions';
import { apiError, leaveRow, ok, renderWithClient } from './transition-test-utils';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe('BPA-BOARDING D4 FR-007', () => {
  it('BP-BOARDING-HANDOVER-AC-001: the handover request carries no label, phone or free-text recipient', async () => {
    api.post.mockResolvedValue(ok({ id: 'h-1' }));
    await recordHandover(
      {
        leave_id: 'leave-1',
        recipient_authorization_id: 'auth-1',
        handed_over_at: '2026-03-25T08:10:00.000Z',
        evidence_ref: 'ev-1',
      },
      { intentId: 'intent-1', idempotencyKey: 'key-1' },
    );
    expect(api.post).toHaveBeenCalledWith(
      '/boarding/handovers',
      {
        intent_id: 'intent-1',
        leave_id: 'leave-1',
        recipient_authorization_id: 'auth-1',
        handed_over_at: '2026-03-25T08:10:00.000Z',
        evidence_ref: 'ev-1',
      },
      { headers: { 'Idempotency-Key': 'key-1' } },
    );
  });

  it('BP-BOARDING-HANDOVER-AC-001: a free-text name instead of an authorization reference is not sent', async () => {
    const user = userEvent.setup();
    renderWithClient(<HandoverForm leave={leaveRow({ status: 'departed' })} online />);
    await user.type(screen.getByLabelText(/Recipient authorization reference/), 'Aunt Mary 0712345678');
    fireEvent.change(screen.getByLabelText(/Handed over at/), { target: { value: '2026-03-25T08:10' } });
    await user.type(screen.getByLabelText(/Evidence reference/), 'ev');
    await user.click(screen.getByRole('button', { name: 'Record handover' }));
    expect(api.post).not.toHaveBeenCalled();
    expect(screen.getByText('Enter the reference from the recipient authorization record')).toBeInTheDocument();
  });

  it('BP-BOARDING-HANDOVER-AC-001: the recorder cannot be the recipient', async () => {
    api.post.mockRejectedValue(apiError(422, 'SEPARATION_OF_DUTIES'));
    const user = userEvent.setup();
    renderWithClient(<HandoverForm leave={leaveRow({ status: 'departed' })} online />);
    await user.type(
      screen.getByLabelText(/Recipient authorization reference/),
      '44444444-4444-4444-8444-444444444444',
    );
    fireEvent.change(screen.getByLabelText(/Handed over at/), { target: { value: '2026-03-25T08:10' } });
    await user.type(screen.getByLabelText(/Evidence reference/), 'ev');
    await user.click(screen.getByRole('button', { name: 'Record handover' }));
    expect(
      await screen.findByText(/The person recording a handover cannot be the recipient/),
    ).toBeInTheDocument();
  });

  it('BP-BOARDING-HANDOVER-AC-001: offline, the handover cannot be sent', () => {
    renderWithClient(<HandoverForm leave={leaveRow({ status: 'departed' })} online={false} />);
    expect(screen.getByRole('button', { name: 'Record handover' })).toBeDisabled();
  });
});
