/**
 * PREFLIGHT G5.2 (checklist Gate 5: "'Saved' requires a server receipt;
 * local-only intent states its device-loss/RPO and revocation boundary") for
 * the payment reversal request (BP-PAYMENT-REVERSAL-001, FR-028):
 *
 * - nothing says \"Reversal requested\" before the server's 2xx;
 * - a dropped network and a 5xx are \"Not confirmed yet\", never requested, and
 *   the retry sends the same intent id and Idempotency-Key;
 * - the parent (`onRequested`) hears about the saved record after the 2xx,
 *   also on the retry path;
 * - typed input is labelled as page-local, and a remount comes back empty.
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

const api = vi.hoisted(() => ({ requestReversal: vi.fn() }));
vi.mock('./collection-reversal-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./collection-reversal-api')>()),
  requestReversal: api.requestReversal,
}));

import { ReversalRequestForm } from './ReversalRequestForm';

const SETTLEMENT = '3f1c9a2e-8b4d-4f6a-9c1e-2d5b7a8c0e11';
const REVERSAL = '9b8a7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';

const record = {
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

function renderForm(onRequested = vi.fn()): { onRequested: ReturnType<typeof vi.fn> } & ReturnType<typeof render> {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const ui: ReactElement = (
    <QueryClientProvider client={client}>
      <ReversalRequestForm initialSettlementId={SETTLEMENT} onRequested={onRequested} />
    </QueryClientProvider>
  );
  return Object.assign(render(ui), { onRequested });
}

async function fillValid(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/Amount to reverse/), '500.00');
  await user.type(screen.getByLabelText(/^Currency/), 'KES');
  await user.type(screen.getByLabelText(/^Reason/), 'Duplicate payment');
}

beforeEach(() => {
  online.value = true;
  api.requestReversal.mockReset();
});

describe('G5.2 payment reversal request: requested only with the server receipt', () => {
  it('shows no requested state while the request awaits its 2xx, then the receipt and the parent', async () => {
    const user = userEvent.setup();
    const reply = deferred<typeof record>();
    api.requestReversal.mockReturnValueOnce(reply.promise);
    const { onRequested } = renderForm();
    await fillValid(user);
    await user.click(screen.getByRole('button', { name: 'Request reversal' }));

    expect(await screen.findByRole('button', { name: 'Requesting…' })).toBeDisabled();
    expect(screen.getByTestId('collection-pending')).toBeInTheDocument();
    expect(screen.queryByText(/Reversal requested for/)).toBeNull();
    expect(onRequested).not.toHaveBeenCalled();
    await act(async () => { reply.resolve(record); });
    expect(await screen.findByText(/Reversal requested for/)).toBeInTheDocument();
    expect(onRequested).toHaveBeenCalledWith(record);
  });

  it.each([
    ['a network drop with no response', networkDrop],
    ['a 5xx answer', serverError],
  ])('%s is not confirmed, never requested, and the retry reuses the intent and tells the parent', async (_label, failure) => {
    const user = userEvent.setup();
    api.requestReversal.mockRejectedValueOnce(failure()).mockResolvedValueOnce(record);
    const { onRequested } = renderForm();
    await fillValid(user);
    await user.click(screen.getByRole('button', { name: 'Request reversal' }));

    expect(await screen.findByText('Not confirmed yet')).toBeInTheDocument();
    expect(screen.queryByText(/Reversal requested for/)).toBeNull();
    expect(onRequested).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/Amount to reverse/)).toHaveValue('500.00');
    await user.click(screen.getByRole('button', { name: 'Check again' }));

    await waitFor(() => expect(onRequested).toHaveBeenCalledWith(record));
    expect(api.requestReversal).toHaveBeenCalledTimes(2);
    expect(api.requestReversal.mock.calls[1][0]).toBe(api.requestReversal.mock.calls[0][0]);
    expect(screen.queryByText('Not confirmed yet')).toBeNull();
  });

  it('says typed input is page-local, and a same-tab reload comes back without it', async () => {
    const user = userEvent.setup();
    api.requestReversal.mockRejectedValueOnce(networkDrop());
    const first = renderForm();
    expect(screen.getByTestId('collection-unsaved-notice')).toHaveTextContent(/only on this page/);
    await fillValid(user);
    await user.click(screen.getByRole('button', { name: 'Request reversal' }));
    await screen.findByText('Not confirmed yet');

    first.unmount();
    renderForm();
    expect(screen.getByLabelText(/Amount to reverse/)).toHaveValue('');
    expect(screen.queryByText('Not confirmed yet')).toBeNull();
    expect(screen.queryByText(/Reversal requested for/)).toBeNull();
  });
});
