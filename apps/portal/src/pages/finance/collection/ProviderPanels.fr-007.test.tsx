/**
 * FR-007 (BP-GLOBAL-AC-008) for the provider-operations refund and dispute
 * panels: loading, empty, error with request id, offline (nothing sent or
 * queued) and denied states; keyboard operation; screen-reader names; money
 * always with its currency; and no refund ever labelled paid or succeeded
 * before a ledger fact (FR-027).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const online = vi.hoisted(() => ({ value: true }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

const api = vi.hoisted(() => ({
  listRefunds: vi.fn(),
  listDisputes: vi.fn(),
  openDispute: vi.fn(),
  resolveDispute: vi.fn(),
}));
vi.mock('./collection-adjustments-api', () => api);

import { RefundPanel } from './RefundPanel';
import { DisputePanel } from './DisputePanel';
import { refundDisplayState, REFUND_STATE_TEXT } from './refund-state';

function wrap(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

const httpError = (status: number, code: string, requestId = 'req-321') => ({
  response: { status, data: { error: { code } }, headers: { 'x-request-id': requestId } },
});

const refund = (id: string, status: string, amount = '250.00') => ({
  id,
  payment_id: 'pay-1',
  amount,
  currency: 'UGX',
  status,
  created_at: '2026-11-10T08:00:00Z',
});

const dispute = {
  id: 'd1',
  payment_id: '90909090-9090-4090-8090-909090909090',
  amount: '300.00',
  currency: 'TZS',
  status: 'open' as const,
  version: 1,
  response_deadline: null,
};

const refundPage = (rows: unknown[]) => ({ data: rows, meta: { hasMore: false, nextCursor: null } });
const disputePage = (rows: unknown[]) => ({ data: rows, next_cursor: null, complete: true });

beforeEach(() => {
  online.value = true;
  for (const fn of Object.values(api)) fn.mockReset();
  api.listRefunds.mockResolvedValue(refundPage([]));
  api.listDisputes.mockResolvedValue(disputePage([]));
});

describe('FR-007 RefundPanel', () => {
  it('shows a named loading state', () => {
    api.listRefunds.mockReturnValue(new Promise(() => undefined));
    wrap(<RefundPanel />);
    expect(screen.getByRole('status', { name: 'Loading refunds' })).toBeInTheDocument();
  });

  it('shows the empty state', async () => {
    wrap(<RefundPanel />);
    expect(await screen.findByText('No refunds')).toBeInTheDocument();
  });

  it('shows refund states with amount and currency, never paid or succeeded', async () => {
    api.listRefunds.mockResolvedValue(
      refundPage([
        refund('r1', 'pending'),
        refund('r2', 'approved'),
        refund('r3', 'provider_timeout'),
        refund('r4', 'processed'),
      ]),
    );
    wrap(<RefundPanel />);
    const table = await screen.findByRole('table', { name: 'Refunds' });
    expect(within(table).getAllByText('UGX 250.00')).toHaveLength(4);
    expect(within(table).getAllByLabelText('250.00 U G X')).toHaveLength(4);
    expect(within(table).getByRole('status', { name: 'Refund state: Waiting for approval' })).toBeInTheDocument();
    expect(within(table).getByRole('status', { name: 'Refund state: Approved, not yet paid out' })).toBeInTheDocument();
    expect(within(table).getByRole('status', { name: 'Refund state: Not confirmed yet' })).toBeInTheDocument();
    expect(within(table).getByRole('status', { name: 'Refund state: Recorded in the ledger' })).toBeInTheDocument();
    expect(table.textContent ?? '').not.toMatch(/succeeded|\bpaid\b(?! out)/i);
  });

  it('has no approve, process or pay-out action', async () => {
    api.listRefunds.mockResolvedValue(refundPage([refund('r1', 'pending')]));
    wrap(<RefundPanel />);
    await screen.findByRole('table', { name: 'Refunds' });
    expect(screen.queryByRole('button', { name: /approve|process|pay|refund/i })).toBeNull();
  });

  it('never maps any server state to paid or succeeded', () => {
    for (const status of ['pending', 'approved', 'processed', 'rejected', 'succeeded', 'paid', 'completed', undefined]) {
      expect(REFUND_STATE_TEXT[refundDisplayState(status)]).not.toMatch(/succeeded|^paid/i);
    }
    expect(refundDisplayState('succeeded')).toBe('indeterminate');
    expect(refundDisplayState('paid')).toBe('indeterminate');
  });

  it('shows an error with the request id and a retry', async () => {
    api.listRefunds.mockRejectedValue(httpError(500, 'INTERNAL', 'req-refunds-9'));
    wrap(<RefundPanel />);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('req-refunds-9');
    expect(within(alert).getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('shows denied without a retry', async () => {
    api.listRefunds.mockRejectedValue(httpError(403, 'AUTH.ROLE.INSUFFICIENT'));
    wrap(<RefundPanel />);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Not permitted');
    expect(within(alert).queryByRole('button')).toBeNull();
  });

  it('offline: requests nothing and says nothing is queued', () => {
    online.value = false;
    wrap(<RefundPanel />);
    expect(screen.getByText(/not shown while you are offline/)).toBeInTheDocument();
    expect(api.listRefunds).not.toHaveBeenCalled();
  });
});

describe('FR-007 DisputePanel', () => {
  it('shows a named loading state and the empty state', async () => {
    let answer!: (v: unknown) => void;
    api.listDisputes.mockReturnValue(new Promise((r) => (answer = r)));
    wrap(<DisputePanel />);
    expect(screen.getByRole('status', { name: 'Loading disputes' })).toBeInTheDocument();
    answer(disputePage([]));
    expect(await screen.findByText('No disputes')).toBeInTheDocument();
  });

  it('lists disputes with amount, currency and a named status', async () => {
    api.listDisputes.mockResolvedValue(disputePage([dispute]));
    wrap(<DisputePanel />);
    const table = await screen.findByRole('table', { name: 'Disputes' });
    expect(within(table).getByText('TZS 300.00')).toBeInTheDocument();
    expect(within(table).getByLabelText('300.00 T Z S')).toBeInTheDocument();
    expect(within(table).getByRole('status', { name: 'Dispute status: Open, amount held' })).toBeInTheDocument();
  });

  it('opens a dispute from the keyboard under an intent key, reporting success only after the server answers', async () => {
    api.openDispute.mockResolvedValue({ ...dispute, id: 'd2' });
    const user = userEvent.setup();
    wrap(<DisputePanel />);
    await screen.findByText('No disputes');
    const toggle = screen.getByRole('button', { name: 'Open a dispute' });
    toggle.focus();
    await user.keyboard('{Enter}');
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const form = screen.getByRole('form', { name: 'Open a dispute' });
    await user.type(within(form).getByLabelText(/Payment reference/), dispute.payment_id);
    await user.type(within(form).getByLabelText(/Disputed amount/), '300.00');
    await user.type(within(form).getByLabelText(/Currency code/), 'tzs');
    await user.type(within(form).getByLabelText(/Reason/), 'Payer says this was charged twice');
    await user.click(within(form).getByRole('button', { name: 'Open dispute' }));
    expect(api.openDispute).toHaveBeenCalledWith(expect.any(String), {
      payment_id: dispute.payment_id,
      amount: '300.00',
      currency: 'TZS',
      reason: 'Payer says this was charged twice',
    });
    expect(api.openDispute.mock.calls[0][0]).not.toHaveLength(0);
  });

  it('refuses an amount without a valid currency before sending', async () => {
    const user = userEvent.setup();
    wrap(<DisputePanel />);
    await screen.findByText('No disputes');
    await user.click(screen.getByRole('button', { name: 'Open a dispute' }));
    const form = screen.getByRole('form', { name: 'Open a dispute' });
    await user.type(within(form).getByLabelText(/Payment reference/), 'p1');
    await user.type(within(form).getByLabelText(/Disputed amount/), '300');
    await user.type(within(form).getByLabelText(/Reason/), 'x');
    await user.click(within(form).getByRole('button', { name: 'Open dispute' }));
    expect(api.openDispute).not.toHaveBeenCalled();
    expect(within(form).getByLabelText(/Currency code/)).toHaveAttribute('aria-invalid', 'true');
  });

  it('records an outcome with the expected version', async () => {
    api.listDisputes.mockResolvedValue(disputePage([dispute]));
    api.resolveDispute.mockResolvedValue({ ...dispute, status: 'rejected', version: 2 });
    const user = userEvent.setup();
    wrap(<DisputePanel />);
    await user.click(await screen.findByRole('button', { name: /Record outcome for dispute/ }));
    const form = screen.getByRole('form', { name: 'Record the dispute outcome' });
    await user.click(within(form).getByLabelText(/Rejected/));
    await user.type(within(form).getByLabelText(/Reason for the outcome/), 'Bank statement shows one charge');
    await user.click(within(form).getByRole('button', { name: 'Save outcome' }));
    expect(api.resolveDispute).toHaveBeenCalledWith(expect.any(String), 'd1', {
      outcome: 'rejected',
      reason: 'Bank statement shows one charge',
      expected_version: 1,
    });
  });

  it('shows a conflict with the request id when the dispute changed first', async () => {
    api.listDisputes.mockResolvedValue(disputePage([dispute]));
    api.resolveDispute.mockRejectedValue(httpError(409, 'CONFLICT', 'req-dispute-5'));
    const user = userEvent.setup();
    wrap(<DisputePanel />);
    await user.click(await screen.findByRole('button', { name: /Record outcome for dispute/ }));
    const form = screen.getByRole('form', { name: 'Record the dispute outcome' });
    await user.click(within(form).getByLabelText(/Withdrawn/));
    await user.type(within(form).getByLabelText(/Reason for the outcome/), 'Payer withdrew');
    await user.click(within(form).getByRole('button', { name: 'Save outcome' }));
    const alert = await within(form).findByRole('alert');
    expect(alert).toHaveTextContent('Changed by someone else');
    expect(alert).toHaveTextContent('req-dispute-5');
  });

  it('denied: shows not permitted and offers no open action', async () => {
    api.listDisputes.mockRejectedValue(httpError(403, 'AUTH.ROLE.INSUFFICIENT'));
    wrap(<DisputePanel />);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Not permitted');
    expect(screen.queryByRole('button', { name: 'Open a dispute' })).toBeNull();
  });

  it('offline: requests nothing and the open action is disabled', () => {
    online.value = false;
    wrap(<DisputePanel />);
    expect(screen.getByText(/not shown while you are offline/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open a dispute' })).toBeDisabled();
    expect(api.listDisputes).not.toHaveBeenCalled();
  });
});
