/**
 * FR-002 (BP-BLUEPRINT-0459-001): a tenant configures only allowlisted event
 * types and an HTTPS destination proven through the verification ceremony.
 * The portal sends HTTPS URL + events + intent_id (with the same
 * Idempotency-Key header), never a secret, and verification goes through
 * POST :id/verify. Denial is discriminated by envelope code.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { WebhooksView } from './WebhooksView';
import {
  envelopeError,
  KEY_ID,
  ORG_ID,
  renderWithClient,
  SECRET,
  SUB_ID,
  subscriptionView,
} from './webhooks-test-harness';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', organization_id: ORG_ID } }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  api.get.mockResolvedValue({ data: { data: [], next_cursor: null } });
});

async function openCreate() {
  renderWithClient(<WebhooksView />);
  await screen.findByText('No webhooks configured');
  fireEvent.click(screen.getByRole('button', { name: /add webhook/i }));
  return screen.findByRole('dialog', { name: /add webhook/i });
}

describe('FR-002 webhook configuration', () => {
  it('rejects a non-HTTPS destination before any request', async () => {
    await openCreate();
    fireEvent.change(screen.getByLabelText(/destination url/i), { target: { value: 'http://hooks.example.org/x' } });
    fireEvent.change(screen.getByLabelText(/event types/i), { target: { value: 'attendance.marked' } });
    fireEvent.click(screen.getByRole('button', { name: /create webhook/i }));
    expect(await screen.findByText('Only HTTPS destinations are allowed.')).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('rejects malformed event type names before any request', async () => {
    await openCreate();
    fireEvent.change(screen.getByLabelText(/destination url/i), { target: { value: 'https://hooks.example.org/x' } });
    fireEvent.change(screen.getByLabelText(/event types/i), { target: { value: 'Not An Event' } });
    fireEvent.click(screen.getByRole('button', { name: /create webhook/i }));
    expect(await screen.findByText(/is not a valid event type name/)).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('creates with HTTPS url, events and one intent id in header and body; sends no secret', async () => {
    api.post.mockResolvedValue({
      data: { subscription: subscriptionView({ status: 'PENDING_VERIFICATION' }), secret: SECRET, key_id: KEY_ID },
    });
    await openCreate();
    fireEvent.change(screen.getByLabelText(/destination url/i), {
      target: { value: 'https://hooks.example.org/brightpath?x=1' },
    });
    fireEvent.change(screen.getByLabelText(/event types/i), {
      target: { value: 'attendance.marked, grades.published' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create webhook/i }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));

    const [path, body, config] = api.post.mock.calls[0];
    expect(path).toBe('/integrations/webhooks');
    expect(body).toEqual({
      organization_id: ORG_ID,
      url: 'https://hooks.example.org/brightpath?x=1',
      events: ['attendance.marked', 'grades.published'],
      intent_id: expect.any(String),
    });
    expect(body).not.toHaveProperty('secret');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('shows the generic event-not-approved message from the server allowlist', async () => {
    api.post.mockRejectedValue(envelopeError(422, 'WEBHOOK.EVENT_TYPE.NOT_APPROVED'));
    await openCreate();
    fireEvent.change(screen.getByLabelText(/destination url/i), { target: { value: 'https://hooks.example.org/x' } });
    fireEvent.change(screen.getByLabelText(/event types/i), { target: { value: 'finance.secret_thing' } });
    fireEvent.click(screen.getByRole('button', { name: /create webhook/i }));
    expect(
      await screen.findByText(/one or more event types are not available for subscription/i),
    ).toBeInTheDocument();
  });

  it('reuses the same intent id when an identical create is retried', async () => {
    api.post.mockRejectedValueOnce(envelopeError(503, 'SERVICE.UNAVAILABLE'));
    api.post.mockResolvedValueOnce({
      data: { subscription: subscriptionView(), secret: null, key_id: KEY_ID },
    });
    await openCreate();
    fireEvent.change(screen.getByLabelText(/destination url/i), { target: { value: 'https://hooks.example.org/x' } });
    fireEvent.change(screen.getByLabelText(/event types/i), { target: { value: 'attendance.marked' } });
    fireEvent.click(screen.getByRole('button', { name: /create webhook/i }));
    await screen.findByText(/reference: req-abc-123/i);
    fireEvent.click(screen.getByRole('button', { name: /create webhook/i }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(api.post.mock.calls[1][1].intent_id).toBe(api.post.mock.calls[0][1].intent_id);
  });

  it('runs the verification ceremony through POST :id/verify with an intent', async () => {
    api.get.mockResolvedValue({
      data: { data: [subscriptionView({ status: 'PENDING_VERIFICATION' })], next_cursor: null },
    });
    api.post.mockResolvedValue({ data: {} });
    renderWithClient(<WebhooksView />);
    fireEvent.click(await screen.findByRole('button', { name: /^verify$/i }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [path, body, config] = api.post.mock.calls[0];
    expect(path).toBe(`/integrations/webhooks/${SUB_ID}/verify`);
    expect(body).toEqual({ organization_id: ORG_ID, intent_id: expect.any(String) });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('shows the generic destination failure on a failed verification', async () => {
    api.get.mockResolvedValue({
      data: { data: [subscriptionView({ status: 'PENDING_VERIFICATION' })], next_cursor: null },
    });
    api.post.mockRejectedValue(envelopeError(422, 'WEBHOOK.VERIFICATION.FAILED'));
    renderWithClient(<WebhooksView />);
    fireEvent.click(await screen.findByRole('button', { name: /^verify$/i }));
    expect(
      await screen.findByText(/we could not reach this address/i),
    ).toBeInTheDocument();
  });

  it('renders the denied page on a disabled-operation code, not by status', async () => {
    api.get.mockRejectedValue(envelopeError(404, 'RELEASE.OPERATION.DISABLED'));
    renderWithClient(<WebhooksView />);
    expect(await screen.findByTestId('webhooks-denied')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /add webhook/i })).not.toBeInTheDocument();
  });

  it('does not render the denied page for a plain 404 without a denial code', async () => {
    api.get.mockRejectedValue(envelopeError(404, 'WEBHOOK.SUBSCRIPTION.NOT_FOUND'));
    renderWithClient(<WebhooksView />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/reference: req-abc-123/i);
    expect(screen.queryByTestId('webhooks-denied')).not.toBeInTheDocument();
  });

  it('renders the denied page on WEBHOOK.OPERATION.NOT_ADMITTED', async () => {
    api.get.mockRejectedValue(envelopeError(403, 'WEBHOOK.OPERATION.NOT_ADMITTED'));
    renderWithClient(<WebhooksView />);
    expect(await screen.findByTestId('webhooks-denied')).toBeInTheDocument();
  });

  it('disables controls and shows the offline banner while offline', async () => {
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => false });
    try {
      renderWithClient(<WebhooksView />);
      expect(await screen.findByText(/you are offline/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /add webhook/i })).toBeDisabled();
    } finally {
      delete (window.navigator as unknown as Record<string, unknown>).onLine;
    }
  });
});
