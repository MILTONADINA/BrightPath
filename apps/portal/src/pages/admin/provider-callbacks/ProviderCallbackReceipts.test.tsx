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
const auth = vi.hoisted(() => ({
  profile: null,
  grantSchools: ['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'],
  getCurrentTenantId: () => 'tenant',
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth }));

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

const SCHOOL = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SECOND = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const page = (next_cursor: string | null = null, operation = RECEIPT.provider_operation) => ({
  data: { items: [{ ...RECEIPT, provider_operation: operation }], next_cursor },
});
/** The list answers from `list`, a single receipt from `one`. */
function serve(one: () => Promise<unknown>) {
  get.mockImplementation((url: string) =>
    url === '/integrations/callbacks/receipts' ? Promise.resolve(page()) : one(),
  );
}

async function pick() {
  fireEvent.click(await screen.findByRole('button', { name: /resend\.email/i }));
}

describe('US-55.1 ProviderCallbackReceipts', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    online.value = true;
    auth.grantSchools = [SCHOOL];
    serve(() => Promise.resolve({ data: RECEIPT }));
  });

  it('US-55.1 shows the empty state when the school has no receipt', async () => {
    get.mockResolvedValue({ data: { items: [], next_cursor: null } });
    render(<ProviderCallbackReceipts />);
    expect(await screen.findByText(/no provider callback receipts/i)).toBeInTheDocument();
  });

  it('US-55.1 receipts are picked from the paged list of the acting school; no id is typed', async () => {
    get.mockResolvedValueOnce(page('cursor-1')).mockResolvedValueOnce(page(null, 'second.page'));
    render(<ProviderCallbackReceipts />);
    fireEvent.click(await screen.findByRole('button', { name: /load more/i }));
    expect(await screen.findByRole('button', { name: /second\.page/i })).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(get.mock.calls[0][1]).toEqual({ params: { limit: 25 }, headers: { 'x-school-id': SCHOOL } });
    expect(get.mock.calls[1][1].params).toEqual({ limit: 25, cursor: 'cursor-1' });
  });

  it('US-55.1 a person at two schools picks one and never sees the other list', async () => {
    auth.grantSchools = [SCHOOL, SECOND];
    get.mockImplementation((_url: string, config: { headers: Record<string, string> }) =>
      Promise.resolve(page(null, config.headers['x-school-id'] === SCHOOL ? 'first.school' : 'second.school')),
    );
    render(<ProviderCallbackReceipts />);
    expect(get).not.toHaveBeenCalled();
    const choose = async (index: number) => {
      fireEvent.mouseDown(screen.getByRole('combobox', { name: /school/i }));
      fireEvent.click((await screen.findAllByRole('option'))[index]);
    };
    await choose(0);
    expect(await screen.findByRole('button', { name: /first\.school/i })).toBeInTheDocument();
    await choose(1);
    expect(await screen.findByRole('button', { name: /second\.school/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /first\.school/i })).not.toBeInTheDocument();
  });

  it('US-55.1 the denied state is distinct', async () => {
    get.mockRejectedValue(failure(403, 'OPERATION.NOT_PERMITTED'));
    render(<ProviderCallbackReceipts />);
    expect(await screen.findByText(/access not granted/i)).toBeInTheDocument();
    expect(screen.queryByText(/something went wrong/i)).not.toBeInTheDocument();
  });

  it('US-55.1 provider-degraded and generic error states are distinct', async () => {
    serve(() => Promise.reject(failure(503, 'PROVIDER.CALLBACK.UNAVAILABLE')));
    render(<ProviderCallbackReceipts />);
    await pick();
    expect(await screen.findByText(/provider callbacks are degraded/i)).toBeInTheDocument();
    serve(() => Promise.reject(failure(500)));
    await pick();
    expect(await screen.findByText(/something went wrong/i)).toBeInTheDocument();
  });

  it('US-55.1 offline is explicit and nothing is queued', () => {
    online.value = false;
    render(<ProviderCallbackReceipts />);
    expect(screen.getByText(/you are offline/i)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
  });

  it('US-55.1 an undone edit keeps the first intent', async () => {
    post.mockRejectedValue(failure(503));
    render(<ProviderCallbackReceipts />);
    await pick();
    await screen.findByText('Version');
    for (const [index, reason] of ['first', 'second', 'first'].entries()) {
      fireEvent.change(screen.getByLabelText(/reason/i), { target: { value: reason } });
      fireEvent.click(screen.getByRole('button', { name: /^reconcile$/i }));
      await waitFor(() => expect(post).toHaveBeenCalledTimes(index + 1));
      await screen.findByRole('button', { name: /^reconcile$/i });
    }
    expect(post.mock.calls[2][1].intent_id).toBe(post.mock.calls[0][1].intent_id);
    expect(post.mock.calls[1][1].intent_id).not.toBe(post.mock.calls[0][1].intent_id);
  });

  it('US-55.1 reconcile requires a reason and sends one intent as Idempotency-Key and intent_id', async () => {
    post.mockResolvedValueOnce({ data: { state: 'RECONCILED' } });
    render(<ProviderCallbackReceipts />);
    await pick();
    expect(await screen.findByText('Version')).toBeInTheDocument();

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
    expect(config.headers['x-school-id']).toBe(SCHOOL);
    expect(await screen.findByText(/reconciliation recorded/i)).toBeInTheDocument();
  });

  it('US-55.1 a stale base_version is reported and the retry reuses the same intent', async () => {
    post.mockRejectedValueOnce(failure(409, 'PROVIDER.CALLBACK.RECEIPT_STALE'));
    post.mockRejectedValueOnce(failure(503));
    render(<ProviderCallbackReceipts />);
    await pick();
    await screen.findByText('Version');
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
