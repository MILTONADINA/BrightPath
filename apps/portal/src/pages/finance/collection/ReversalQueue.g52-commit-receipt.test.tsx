/**
 * PREFLIGHT G5.2 (checklist Gate 5: "'Saved' requires a server receipt") for
 * the reversal approval decision (apply or reject, BP-PAYMENT-REVERSAL-001):
 *
 * - nothing says \"Recorded\" or the decision is applied before the server's 2xx;
 * - a dropped network or a 5xx leaves the row \"Not confirmed yet\", never
 *   recorded; the retry (same decision) sends the same intent id;
 * - after the 2xx the queue's parent hears about the decided record, also on
 *   the retry path.
 *
 * Only the reversal API functions are mocked, so the screen's own retry is what
 * is under test (the layer's automatic resends would otherwise hide it).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';

const online = { value: true };
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

const api = vi.hoisted(() => ({ decideReversal: vi.fn(), listReversals: vi.fn() }));
vi.mock('./collection-reversal-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./collection-reversal-api')>()),
  decideReversal: api.decideReversal,
  listReversals: api.listReversals,
}));

import { ReversalQueue } from './ReversalQueue';

const SETTLEMENT = '3f1c9a2e-8b4d-4f6a-9c1e-2d5b7a8c0e11';
const REVERSAL = '9b8a7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';

const requested = {
  id: REVERSAL,
  kind: 'reversal' as const,
  origin: 'manual',
  obligation_id: null,
  settlement_id: SETTLEMENT,
  amount: '500.00',
  currency: 'KES',
  status: 'requested' as const,
  correction_of: null,
  version: 1,
  is_payment: false as const,
};
const applied = { ...requested, status: 'applied' as const, version: 2 };

const networkDrop = () => Object.assign(new Error('Network Error'), { isAxiosError: true });
const serverError = () => Object.assign(new Error('bad gateway'), {
  isAxiosError: true,
  response: { status: 503, data: {} },
});

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
}

function renderQueue() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const ui: ReactElement = (
    <QueryClientProvider client={client}>
      <ReversalQueue />
    </QueryClientProvider>
  );
  return render(ui);
}

const applyButton = () => screen.getByRole('button', { name: `Apply reversal ${REVERSAL}` });

beforeEach(() => {
  online.value = true;
  api.decideReversal.mockReset();
  api.listReversals.mockReset();
  api.listReversals.mockResolvedValue({ data: [requested], next_cursor: null, complete: true });
});

describe('G5.2 reversal decision: recorded only with the server receipt', () => {
  it('shows no recorded state while the apply awaits its 2xx, then the receipt and the parent', async () => {
    const user = userEvent.setup();
    const reply = deferred<typeof applied>();
    api.decideReversal.mockReturnValueOnce(reply.promise);
    renderQueue();
    await user.click(await screen.findByRole('button', { name: `Apply reversal ${REVERSAL}` }));

    expect(applyButton()).toBeDisabled();
    expect(screen.queryByText(/Recorded: applied/)).toBeNull();
    expect(screen.queryByText(/Decision recorded for settlement/)).toBeNull();
    await act(async () => { reply.resolve(applied); });
    expect(await screen.findByText('Recorded: applied')).toBeInTheDocument();
    expect(await screen.findByText(/Decision recorded for settlement/)).toHaveTextContent('applied');
  });

  it.each([
    ['a network drop with no response', networkDrop],
    ['a 5xx answer', serverError],
  ])('%s is not confirmed, never recorded, and the retry of the same decision tells the parent', async (_label, failure) => {
    const user = userEvent.setup();
    api.decideReversal.mockRejectedValueOnce(failure()).mockResolvedValueOnce(applied);
    renderQueue();
    await user.click(await screen.findByRole('button', { name: `Apply reversal ${REVERSAL}` }));

    expect(await screen.findByText('Not confirmed yet')).toBeInTheDocument();
    expect(screen.queryByText(/Recorded: applied/)).toBeNull();
    expect(screen.queryByText(/Decision recorded for settlement/)).toBeNull();
    await user.click(applyButton());

    expect(await screen.findByText(/Decision recorded for settlement/)).toBeInTheDocument();
    expect(api.decideReversal).toHaveBeenCalledTimes(2);
    expect(api.decideReversal.mock.calls[1][0]).toBe(api.decideReversal.mock.calls[0][0]);
    expect(api.decideReversal.mock.calls[1][2]).toBe('apply');
    await waitFor(() => expect(screen.queryByText('Not confirmed yet')).toBeNull());
  });
});
