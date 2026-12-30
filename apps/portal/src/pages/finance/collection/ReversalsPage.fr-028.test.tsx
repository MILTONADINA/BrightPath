/**
 * FR-028 (BP-PAYMENT-REVERSAL-001, BP-PAYMENT-REVERSAL-AC-001): the portal
 * reversal screen posts the declared FinanceLedgerReversalRequestDto to the
 * catalogued route, lists requested reversals and sends a distinct decision
 * per row. The server's refusal (requester deciding) is shown, never hidden.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactElement } from 'react';

const online = { value: true };
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: http }));

import ReversalsPage from './ReversalsPage';
import { reversalFieldError, toReversalInput } from './reversal-form';
import { REVERSAL_PATHS } from './collection-reversal-api';

const SETTLEMENT = '3f1c9a2e-8b4d-4f6a-9c1e-2d5b7a8c0e11';
const OBLIGATION = '7a2b4c6d-1e3f-4a5b-8c7d-9e0f1a2b3c4d';
const REVERSAL = '9b8a7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';

const record = (status: string) => ({
  id: REVERSAL,
  kind: 'reversal',
  origin: 'manual',
  obligation_id: null,
  settlement_id: SETTLEMENT,
  amount: '500.00',
  currency: 'KES',
  status,
  correction_of: null,
  version: 1,
  is_payment: false,
});

function wrap(ui: ReactElement, path = '/finance/collection/reversals') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

const emptyPage = { data: { data: [], next_cursor: null, complete: true } };

/** The payment list read (B1229), answered apart from the reversal queue. */
const REPORT = '/finance/ledger-reports/settlements';
const emptyReport = {
  data: {
    as_of: '2026-12-29T00:00:00.000Z', source_version: '1', cohort_digest: 'd', settlement_count: 0,
    currency_groups: [], untracked_states: [], rows: [], next_cursor: null, completeness: 'COMPLETE',
  },
};
const serveQueue = (...pages: unknown[]) => {
  let call = 0;
  http.get.mockImplementation((path: string) =>
    Promise.resolve(path === REPORT ? emptyReport : pages[Math.min(call++, pages.length - 1)]),
  );
};

beforeEach(() => {
  online.value = true;
  http.get.mockReset();
  http.post.mockReset();
});

describe('FR-028 BP-PAYMENT-REVERSAL-001 reversal screen', () => {
  it('BP-PAYMENT-REVERSAL-001 row FR-028: request posts the declared DTO with the intent in body and header, settlement preselected from the link', async () => {
    serveQueue(emptyPage);
    http.post.mockResolvedValue({ data: record('requested') });
    wrap(<ReversalsPage />, `/finance/collection/reversals?settlement=${SETTLEMENT}`);

    expect(screen.getByRole('heading', { name: 'Reverse a payment' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Payment to reverse/)).toHaveValue(SETTLEMENT);
    await userEvent.type(screen.getByLabelText(/Amount to reverse/), '500.00');
    await userEvent.type(screen.getByLabelText(/Currency/), 'kes');
    await userEvent.type(screen.getByLabelText(/Reason/), 'Cheque returned unpaid');
    await userEvent.click(screen.getByRole('button', { name: 'Request reversal' }));

    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(1));
    const [path, body, config] = http.post.mock.calls[0];
    expect(path).toBe(REVERSAL_PATHS.reversals);
    expect(path).toBe('/finance/reversals');
    expect(body).toEqual({
      settlement_id: SETTLEMENT,
      amount: '500.00',
      currency: 'KES',
      reason: 'Cheque returned unpaid',
      intent_id: expect.any(String),
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText(/Nothing changes until an approver applies it/)).toBeInTheDocument();
  });

  it('BP-PAYMENT-REVERSAL-001 row FR-028: an explicit unwind line is sent only when named; malformed money is refused before sending', () => {
    const base = {
      settlementId: SETTLEMENT,
      amount: '500.00',
      currency: 'KES',
      reason: 'Mis-recorded payment',
      unwindObligation: '',
      unwindAmount: '',
    };
    expect(reversalFieldError(base)).toBeNull();
    expect(reversalFieldError({ ...base, amount: '500' })).toMatch(/two decimal places/);
    expect(reversalFieldError({ ...base, settlementId: 'abc' })).toBe('Choose the payment to reverse.');
    expect(reversalFieldError({ ...base, unwindObligation: OBLIGATION })).toMatch(/unwind amount/);
    expect(reversalFieldError({ ...base, unwindObligation: OBLIGATION, unwindAmount: '200.00' })).toBeNull();
    expect(toReversalInput(base)).not.toHaveProperty('unwind');
    expect(toReversalInput({ ...base, unwindObligation: OBLIGATION, unwindAmount: '200.00' }).unwind).toEqual([
      { obligation_id: OBLIGATION, amount: '200.00' },
    ]);
  });

  it('BP-PAYMENT-REVERSAL-001 row FR-028 (decide): the queue lists requested reversals and Apply posts the decision route', async () => {
    serveQueue({ data: { data: [record('requested')], next_cursor: null, complete: true } });
    http.post.mockResolvedValue({ data: record('applied') });
    wrap(<ReversalsPage />);

    const apply = await screen.findByRole('button', { name: `Apply reversal ${REVERSAL}` });
    expect(http.get).toHaveBeenCalledWith('/finance/reversals', {
      params: { status: 'requested', limit: 25 },
    });
    await userEvent.click(apply);
    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(1));
    const [path, body, config] = http.post.mock.calls[0];
    expect(path).toBe(`/finance/reversals/${REVERSAL}/decision`);
    expect(body).toEqual({ intent_id: expect.any(String), decision: 'apply' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText('Recorded: applied')).toBeInTheDocument();
  });

  it('BP-PAYMENT-REVERSAL-001 row FR-028 (approval): the recorded decision stays on screen after the decided row leaves the requested queue', async () => {
    serveQueue({ data: { data: [record('requested')], next_cursor: null, complete: true } }, emptyPage);
    http.post.mockResolvedValue({ data: record('applied') });
    wrap(<ReversalsPage />);

    await userEvent.click(await screen.findByRole('button', { name: `Apply reversal ${REVERSAL}` }));
    expect(await screen.findByText('No reversals waiting')).toBeInTheDocument();
    expect(screen.getByText(`Decision recorded for settlement ${SETTLEMENT}: applied`)).toBeInTheDocument();
  });

  it('BP-PAYMENT-REVERSAL-001 row FR-028 (separation of duties): a 403 for the requester deciding is shown as Not permitted', async () => {
    serveQueue({ data: { data: [record('requested')], next_cursor: null, complete: true } });
    http.post.mockRejectedValue({
      isAxiosError: true,
      response: { status: 403, data: { message: 'Requester cannot decide' }, headers: {} },
    });
    wrap(<ReversalsPage />);

    await userEvent.click(await screen.findByRole('button', { name: `Reject reversal ${REVERSAL}` }));
    expect(await screen.findByText('Not permitted')).toBeInTheDocument();
    expect(http.post.mock.calls[0][1]).toEqual({ intent_id: expect.any(String), decision: 'reject' });
    expect(screen.queryByText(/^Recorded:/)).not.toBeInTheDocument();
  });

  it('BP-PAYMENT-REVERSAL-001 row FR-006: offline, the request is not sent', async () => {
    online.value = false;
    serveQueue(emptyPage);
    wrap(<ReversalsPage />);
    expect(screen.getByRole('button', { name: 'Request reversal' })).toBeDisabled();
    expect(http.post).not.toHaveBeenCalled();
  });

  it('BP-PAYMENT-REVERSAL-001 row FR-028 (saved after answer): a request is not shown as saved until the server answers', async () => {
    serveQueue(emptyPage);
    let answer: (value: unknown) => void = () => undefined;
    http.post.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    wrap(<ReversalsPage />, `/finance/collection/reversals?settlement=${SETTLEMENT}`);

    await userEvent.type(screen.getByLabelText(/Amount to reverse/), '500.00');
    await userEvent.type(screen.getByLabelText(/Currency/), 'KES');
    await userEvent.type(screen.getByLabelText(/Reason/), 'Cheque returned unpaid');
    await userEvent.click(screen.getByRole('button', { name: 'Request reversal' }));

    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(1));
    expect(http.post.mock.calls[0][0]).toBe('/finance/reversals');
    expect(screen.queryByText(/Nothing changes until an approver applies it/)).not.toBeInTheDocument();
    answer({ data: record('requested') });
    expect(await screen.findByText(/Nothing changes until an approver applies it/)).toBeInTheDocument();
  });

  it('BP-PAYMENT-REVERSAL-001 row FR-028 (decided after answer): Apply is shown as recorded only after the decision route answers', async () => {
    serveQueue({ data: { data: [record('requested')], next_cursor: null, complete: true } });
    let answer: (value: unknown) => void = () => undefined;
    http.post.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    wrap(<ReversalsPage />);

    await userEvent.click(await screen.findByRole('button', { name: `Apply reversal ${REVERSAL}` }));
    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(1));
    expect(http.post.mock.calls[0][0]).toBe(`/finance/reversals/${REVERSAL}/decision`);
    expect(screen.queryByText('Recorded: applied')).not.toBeInTheDocument();
    answer({ data: record('applied') });
    expect(await screen.findByText('Recorded: applied')).toBeInTheDocument();
  });
});
