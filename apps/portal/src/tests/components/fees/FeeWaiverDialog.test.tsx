/**
 * FeeWaiverDialog (feature 19 FR-020, FR-007): MUI v7 dialog that submits one
 * exact waiver to POST /finance/waivers under an intent key, reports success
 * only after the server answers, and shows denied, error-with-request-id and
 * offline states.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const online = vi.hoisted(() => ({ value: true }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

const api = vi.hoisted(() => ({ requestWaiver: vi.fn() }));
vi.mock('@/pages/finance/collection/collection-adjustments-api', () => api);

import { FeeWaiverDialog } from '@/components/fees/FeeWaiverDialog';

const props = {
  open: true,
  onOpenChange: vi.fn(),
  invoiceId: '33333333-3333-4333-8333-333333333333',
  studentName: 'Learner A',
  totalAmount: '10000.00',
  currency: 'NGN',
};

const httpError = (status: number, code: string, requestId = 'req-777') => ({
  response: { status, data: { error: { code } }, headers: { 'x-request-id': requestId } },
});

async function fill(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/Waiver amount/), '400.00');
  await user.type(screen.getByLabelText(/Waiver policy reference/), 'school-waiver-policy-v1');
  await user.type(screen.getByLabelText(/Reason for the waiver/), 'Bursary committee decision');
}

beforeEach(() => {
  online.value = true;
  api.requestWaiver.mockReset();
  props.onOpenChange = vi.fn();
});

describe('FeeWaiverDialog', () => {
  it('is an accessible MUI dialog with the outstanding amount and its currency', () => {
    render(<FeeWaiverDialog {...props} />);
    const dialog = screen.getByRole('dialog', { name: /Request a fee waiver/ });
    expect(within(dialog).getByText('NGN 10,000.00')).toBeInTheDocument();
    expect(within(dialog).getByRole('radiogroup', { name: 'Waiver type' })).toBeInTheDocument();
    expect(screen.queryByText(/KES|KSh/)).not.toBeInTheDocument();
  });

  it('does not render when closed', () => {
    render(<FeeWaiverDialog {...props} open={false} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('refuses to send an incomplete request and says what is missing', async () => {
    const user = userEvent.setup();
    render(<FeeWaiverDialog {...props} />);
    await user.click(screen.getByRole('button', { name: 'Request waiver' }));
    expect(api.requestWaiver).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/Reason for the waiver/)).toHaveAttribute('aria-invalid', 'true');
  });

  it('submits through the waiver route with an intent key and reports success only after the server answers', async () => {
    let answer!: (v: unknown) => void;
    api.requestWaiver.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const user = userEvent.setup();
    render(<FeeWaiverDialog {...props} />);
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Request waiver' }));
    expect(api.requestWaiver).toHaveBeenCalledWith(expect.any(String), {
      invoice_id: props.invoiceId,
      amount: '400.00',
      currency: 'NGN',
      reason: 'Bursary committee decision',
      policy_reference: 'school-waiver-policy-v1',
    });
    expect(api.requestWaiver.mock.calls[0][0]).not.toHaveLength(0);
    expect(screen.queryByText(/Waiver requested/)).not.toBeInTheDocument();
    answer({ id: 'w1', invoice_id: props.invoiceId, amount: '400.00', currency: 'NGN', status: 'requested', version: 1, kind: 'waiver' });
    expect(await screen.findByText(/Waiver requested/)).toBeInTheDocument();
    expect(screen.queryByText(/paid/i)).not.toBeInTheDocument();
  });

  it('a full waiver sends the whole outstanding amount', async () => {
    api.requestWaiver.mockResolvedValue({ id: 'w2', invoice_id: props.invoiceId, amount: '10000.00', currency: 'NGN', status: 'requested', version: 1, kind: 'waiver' });
    const user = userEvent.setup();
    render(<FeeWaiverDialog {...props} />);
    await user.click(screen.getByLabelText('The whole outstanding amount'));
    await user.type(screen.getByLabelText(/Waiver policy reference/), 'policy-v1');
    await user.type(screen.getByLabelText(/Reason for the waiver/), 'Orphan support');
    await user.click(screen.getByRole('button', { name: 'Request waiver' }));
    expect(api.requestWaiver.mock.calls[0][1]).toMatchObject({ amount: '10000.00' });
  });

  it('shows the denied state without a retry', async () => {
    api.requestWaiver.mockRejectedValue(httpError(403, 'AUTH.ROLE.INSUFFICIENT'));
    const user = userEvent.setup();
    render(<FeeWaiverDialog {...props} />);
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Request waiver' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Not permitted');
    expect(within(alert).queryByRole('button')).toBeNull();
  });

  it('shows an error with the request id for support', async () => {
    api.requestWaiver.mockRejectedValue(httpError(409, 'FINANCE.HEADROOM.EXCEEDED', 'req-headroom-1'));
    const user = userEvent.setup();
    render(<FeeWaiverDialog {...props} />);
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Request waiver' }));
    expect(await screen.findByText('req-headroom-1')).toBeInTheDocument();
    expect(screen.queryByText(/Waiver requested/)).not.toBeInTheDocument();
  });

  it('a lost response stays not confirmed and a retry reuses the same intent', async () => {
    api.requestWaiver.mockRejectedValueOnce(new Error('Network Error'));
    api.requestWaiver.mockResolvedValueOnce({ id: 'w3', invoice_id: props.invoiceId, amount: '400.00', currency: 'NGN', status: 'requested', version: 1, kind: 'waiver' });
    const user = userEvent.setup();
    render(<FeeWaiverDialog {...props} />);
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Request waiver' }));
    expect(await screen.findByText('Not confirmed yet')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByText(/Waiver requested/);
    expect(api.requestWaiver.mock.calls[1][0]).toBe(api.requestWaiver.mock.calls[0][0]);
  });

  it('offline: shows the banner and sends nothing', async () => {
    online.value = false;
    render(<FeeWaiverDialog {...props} />);
    expect(screen.getByText('You are offline')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Request waiver' })).toBeDisabled();
    expect(api.requestWaiver).not.toHaveBeenCalled();
  });

  it('without a recorded currency nothing can be requested and no currency is assumed', () => {
    render(<FeeWaiverDialog {...props} currency={null} />);
    expect(screen.getByText(/no recorded currency/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Request waiver' })).toBeDisabled();
    expect(screen.getByText('Amount unavailable')).toBeInTheDocument();
  });

  it('Cancel closes the dialog', async () => {
    const user = userEvent.setup();
    render(<FeeWaiverDialog {...props} />);
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
  });
});
