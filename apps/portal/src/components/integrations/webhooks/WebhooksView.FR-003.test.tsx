/**
 * FR-003 (BP-BLUEPRINT-0459-001): the webhook secret is shown once, is
 * rotatable and revocable, and is never shown again. The portal keeps it only
 * in the reveal dialog's state: after closing, it is absent from the DOM and
 * from the react-query caches (queries and mutations).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { WebhooksView } from './WebhooksView';
import {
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

function cacheText(client: import('@tanstack/react-query').QueryClient): string {
  const queries = client.getQueryCache().getAll().map((q) => q.state.data);
  const mutations = client.getMutationCache().getAll().map((m) => m.state.data);
  return JSON.stringify({ queries, mutations });
}

beforeEach(() => {
  vi.clearAllMocks();
  api.get.mockResolvedValue({ data: { data: [subscriptionView()], next_cursor: null } });
});

async function createWithSecret() {
  api.post.mockResolvedValue({
    data: { subscription: subscriptionView({ status: 'PENDING_VERIFICATION' }), secret: SECRET, key_id: KEY_ID },
  });
  const utils = renderWithClient(<WebhooksView />);
  await screen.findByTestId('webhook-row');
  fireEvent.click(screen.getByRole('button', { name: /add webhook/i }));
  fireEvent.change(screen.getByLabelText(/destination url/i), { target: { value: 'https://hooks.example.org/x' } });
  fireEvent.change(screen.getByLabelText(/event types/i), { target: { value: 'attendance.marked' } });
  fireEvent.click(screen.getByRole('button', { name: /create webhook/i }));
  await screen.findByRole('dialog', { name: /webhook created/i });
  return utils;
}

describe('FR-003 one-time secret', () => {
  it('shows the secret once with the warning, a copy control and an announcement', async () => {
    await createWithSecret();
    const dialog = screen.getByRole('dialog', { name: /webhook created/i });
    expect(within(dialog).getByTestId('webhook-secret-value')).toHaveValue(SECRET);
    expect(within(dialog).getByText('Copy this secret now. We will not show it again.')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /copy secret/i })).toBeInTheDocument();
    const live = within(dialog).getAllByRole('status').find((el) => el.getAttribute('aria-live') === 'assertive');
    expect(live).toHaveTextContent(/signing secret shown/i);
  });

  it('removes the secret from the DOM and every cache after the dialog closes', async () => {
    const { client } = await createWithSecret();
    fireEvent.click(screen.getByRole('button', { name: /i have saved it/i }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: /webhook created/i })).not.toBeInTheDocument(),
    );
    expect(document.body.innerHTML).not.toContain(SECRET);
    expect(cacheText(client)).not.toContain(SECRET);
  });

  it('never stores the secret in the query or mutation cache even while shown', async () => {
    const { client } = await createWithSecret();
    expect(cacheText(client)).not.toContain(SECRET);
  });

  it('does not close the reveal on a backdrop click', async () => {
    await createWithSecret();
    const backdrop = document.querySelector('.MuiBackdrop-root');
    if (backdrop) fireEvent.click(backdrop);
    expect(screen.getByRole('dialog', { name: /webhook created/i })).toBeInTheDocument();
  });

  it('explains instead of showing anything when an idempotent replay returns no secret', async () => {
    api.post.mockResolvedValue({ data: { subscription: subscriptionView(), secret: null, key_id: KEY_ID } });
    renderWithClient(<WebhooksView />);
    await screen.findByTestId('webhook-row');
    fireEvent.click(screen.getByRole('button', { name: /rotate secret/i }));
    fireEvent.click(await screen.findByRole('button', { name: /^rotate$/i }));
    const dialog = await screen.findByRole('dialog', { name: /new signing secret/i });
    expect(within(dialog).queryByTestId('webhook-secret-value')).not.toBeInTheDocument();
    expect(within(dialog).getAllByText(/already shown and cannot be displayed again/i).length).toBeGreaterThan(0);
  });

  it('rotates through POST :id/rotate-secret with an intent and reveals the new secret once', async () => {
    api.post.mockResolvedValue({ data: { subscription: subscriptionView(), secret: SECRET, key_id: KEY_ID } });
    renderWithClient(<WebhooksView />);
    await screen.findByTestId('webhook-row');
    fireEvent.click(screen.getByRole('button', { name: /rotate secret/i }));
    fireEvent.click(await screen.findByRole('button', { name: /^rotate$/i }));
    const dialog = await screen.findByRole('dialog', { name: /new signing secret/i });
    expect(within(dialog).getByTestId('webhook-secret-value')).toHaveValue(SECRET);
    const [path, body, config] = api.post.mock.calls[0];
    expect(path).toBe(`/integrations/webhooks/${SUB_ID}/rotate-secret`);
    expect(body).toEqual({ organization_id: ORG_ID, intent_id: expect.any(String) });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    fireEvent.click(within(dialog).getByRole('button', { name: /i have saved it/i }));
    await waitFor(() => expect(document.body.innerHTML).not.toContain(SECRET));
  });

  it('revokes through DELETE :id with scope and intent after confirmation', async () => {
    api.delete.mockResolvedValue({ data: { cancelled: 0 } });
    renderWithClient(<WebhooksView />);
    await screen.findByTestId('webhook-row');
    fireEvent.click(screen.getByRole('button', { name: /^revoke$/i }));
    const confirm = await screen.findByRole('dialog', { name: /revoke webhook/i });
    fireEvent.click(within(confirm).getByRole('button', { name: /^revoke$/i }));
    await waitFor(() => expect(api.delete).toHaveBeenCalledTimes(1));
    const [path, config] = api.delete.mock.calls[0];
    expect(path).toBe(`/integrations/webhooks/${SUB_ID}`);
    expect(config.params).toEqual({ organization_id: ORG_ID, intent_id: expect.any(String) });
    expect(config.headers['Idempotency-Key']).toBe(config.params.intent_id);
  });

  it('disables through PATCH with the compare-and-set version', async () => {
    api.patch.mockResolvedValue({ data: subscriptionView({ status: 'DISABLED' }) });
    renderWithClient(<WebhooksView />);
    await screen.findByTestId('webhook-row');
    fireEvent.click(screen.getByRole('button', { name: /^disable$/i }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(1));
    const [path, body, config] = api.patch.mock.calls[0];
    expect(path).toBe(`/integrations/webhooks/${SUB_ID}`);
    expect(body).toEqual({ organization_id: ORG_ID, intent_id: expect.any(String), version: 3, enabled: false });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });
});
