import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ProviderCallbackReceipts from './ProviderCallbackReceipts';

// Row US-55.1 (feature 55): operator receipt lookup and reconciliation.
// Distinct loading/empty/error/offline/denied/degraded states, a required
// reason, one client intent as Idempotency-Key and intent_id, base_version
// from the reviewed receipt, and a live-region announcement of the result.

const { get, post, online } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  online: { value: true },
}));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

const ID = '11111111-1111-4111-8111-111111111111';
const RECEIPT = {
  id: ID,
  provider_operation: 'resend.email.delivery-status',
  contract_version: 1,
  environment: 'production',
  state: 'CONFLICT',
  received_at: new Date(Date.now() - 10 * 60_000).toISOString(),
  duplicate_count: 1,
  version: 3,
  retained_result: { status: 'delivered' },
  organization_id: null,
  open_reconciliations: 1,
};

function failure(status: number, code?: string) {
  return Object.assign(new Error('request failed'), {
    response: { status, data: code ? { error: { code } } : {} },
  });
}

async function lookUp() {
  fireEvent.change(screen.getByLabelText(/receipt id/i), { target: { value: ID } });
  fireEvent.click(screen.getByRole('button', { name: /look up/i }));
}

describe('US-55.1 ProviderCallbackReceipts', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    online.value = true;
  });

  it('US-55.1 shows the empty state before any lookup and never lists invented events', () => {
    render(<ProviderCallbackReceipts />);
    expect(screen.getByText(/no events waiting for reconciliation/i)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('US-55.1 the denied state is distinct (deny-by-default until OWNER-GRANT-001)', async () => {
    get.mockRejectedValueOnce(failure(403, 'OPERATION.NOT_PERMITTED'));
    render(<ProviderCallbackReceipts />);
    await lookUp();
    expect(await screen.findByText(/access not granted/i)).toBeInTheDocument();
    expect(screen.queryByText(/something went wrong/i)).not.toBeInTheDocument();
  });

  it('US-55.1 provider-degraded and generic error states are distinct', async () => {
    get.mockRejectedValueOnce(failure(503, 'PROVIDER.CALLBACK.UNAVAILABLE'));
    render(<ProviderCallbackReceipts />);
    await lookUp();
    expect(await screen.findByText(/provider callbacks are degraded/i)).toBeInTheDocument();
    get.mockRejectedValueOnce(failure(500));
    fireEvent.click(screen.getByRole('button', { name: /look up/i }));
    expect(await screen.findByText(/something went wrong/i)).toBeInTheDocument();
  });

  it('US-55.1 offline is explicit and nothing is queued', () => {
    online.value = false;
    render(<ProviderCallbackReceipts />);
    expect(screen.getByText(/you are offline/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/receipt id/i), { target: { value: ID } });
    expect(screen.getByRole('button', { name: /look up/i })).toBeDisabled();
    expect(get).not.toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
  });

  it('US-55.1 reconcile requires a reason and sends one intent as Idempotency-Key and intent_id', async () => {
    get.mockResolvedValue({ data: RECEIPT });
    post.mockResolvedValueOnce({ data: { state: 'RECONCILED' } });
    render(<ProviderCallbackReceipts />);
    await lookUp();
    expect(await screen.findByText('CONFLICT')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^reconcile$/i }));
    expect(post).not.toHaveBeenCalled();
    expect(screen.getByText(/give a reason/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/reason/i), {
      target: { value: 'Matches the provider dashboard' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^reconcile$/i }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe(`/integrations/callbacks/receipts/${ID}/reconcile`);
    expect(body).toMatchObject({
      base_version: 3,
      outcome: 'RECONCILED',
      reason: 'Matches the provider dashboard',
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText(/reconciliation recorded/i)).toBeInTheDocument();
  });

  it('US-55.1 a stale base_version is reported and the retry reuses the same intent', async () => {
    get.mockResolvedValue({ data: RECEIPT });
    post.mockRejectedValueOnce(failure(409, 'PROVIDER.CALLBACK.RECEIPT_STALE'));
    post.mockRejectedValueOnce(failure(503));
    render(<ProviderCallbackReceipts />);
    await lookUp();
    await screen.findByText('CONFLICT');
    fireEvent.change(screen.getByLabelText(/reason/i), { target: { value: 'Late delivery' } });
    fireEvent.click(screen.getByRole('button', { name: /^reconcile$/i }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/the receipt changed/i);
    expect(screen.getByText(/reconciliation not recorded/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^reconcile$/i }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1][1].intent_id).toBe(post.mock.calls[0][1].intent_id);
  });
});
