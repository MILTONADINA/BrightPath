/**
 * US-06.7 — Hand over custody to a currently authorized recipient
 * (BP-BOARDING-HANDOVER-AC-001). Only an explicit recipient authorization can
 * be named; a refused or disputed recipient shows the human safety procedure
 * and the screen never proceeds on its own.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HandoverForm } from '@/components/boarding/transitions/HandoverForm';
import { apiError, leaveRow, ok, postCall, renderWithClient } from './transition-test-utils';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

const departed = leaveRow({ status: 'departed', sign_out_time: '2026-03-25T08:05:00.000Z' });
const AUTH_ID = '44444444-4444-4444-8444-444444444444';

beforeEach(() => {
  vi.clearAllMocks();
});

async function fillHandover() {
  const user = userEvent.setup();
  renderWithClient(<HandoverForm leave={departed} online />);
  await user.type(screen.getByLabelText(/Recipient authorization reference/), AUTH_ID);
  fireEvent.change(screen.getByLabelText(/Handed over at \(observed\)/), { target: { value: '2026-03-25T08:10' } });
  await user.type(screen.getByLabelText(/Evidence reference/), 'ID card checked at gate');
  return user;
}

describe('BPA-BOARDING D4 US-06.7', () => {
  it('BP-BOARDING-HANDOVER-AC-001: there is no guardian label, phone or free-text recipient field', () => {
    renderWithClient(<HandoverForm leave={departed} online />);
    expect(screen.queryByLabelText(/phone/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/guardian/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/contact/i)).not.toBeInTheDocument();
    expect(screen.getByText(/A leave approval, a\s+guardian label or a phone number is not enough/)).toBeInTheDocument();
  });

  it.each(['RECIPIENT_NOT_AUTHORIZED', 'DISPUTED'])(
    'BP-BOARDING-HANDOVER-AC-001: %s shows the human safety procedure and never proceeds',
    async (code) => {
      api.post.mockRejectedValue(apiError(code === 'DISPUTED' ? 409 : 422, code));
      const user = await fillHandover();
      await user.click(screen.getByRole('button', { name: 'Record handover' }));

      const notice = await screen.findByTestId('attempt-safety-procedure');
      expect(notice).toHaveTextContent(
        "We can't confirm this person may collect the learner. Follow your school's safety procedure.",
      );
      expect(notice).toHaveTextContent('Do not release the learner');
      // No automatic retry and no "proceed anyway" path.
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(api.post).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('button', { name: /proceed|override|continue/i })).not.toBeInTheDocument();
      expect(screen.queryByText('Handover is recorded.')).not.toBeInTheDocument();
    },
  );

  it('BP-BOARDING-HANDOVER-AC-001: a handover names the recipient by authorization reference only', async () => {
    api.post.mockResolvedValue(ok({ id: 'h-1' }));
    const user = await fillHandover();
    await user.click(screen.getByRole('button', { name: 'Record handover' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const call = postCall(api.post, 0);
    expect(call.path).toBe('/boarding/handovers');
    expect(Object.keys(call.body).sort()).toEqual(
      ['evidence_ref', 'handed_over_at', 'intent_id', 'leave_id', 'recipient_authorization_id'].sort(),
    );
    expect(call.body.recipient_authorization_id).toBe(AUTH_ID);
    expect(await screen.findByText('Handover is recorded.')).toBeInTheDocument();
  });
});
