/**
 * FR-013 (BP-BLUEPRINT-0459-001): listing and history are school-scoped,
 * paged at 100 or fewer, and never show secrets or full payloads. The list
 * shows the destination host only; delivery history shows attempt, status
 * class, latency and the indeterminate flag and drops anything else even if a
 * server leaked it. Replay sends only FAILED delivery ids (<= 100).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { WebhooksView } from './WebhooksView';
import {
  deliveryRow,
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

const FULL_URL = 'https://hooks.example.org/private/path?token=abc123';
const LEAKED_PAYLOAD = '{"student_name":"Leaky Payload"}';

function routeGets(deliveries: unknown[]) {
  api.get.mockImplementation((path: string) => {
    if (path.endsWith('/deliveries')) {
      return Promise.resolve({ data: { data: deliveries, next_cursor: null } });
    }
    // A misbehaving server leaking a full URL and secret must not reach the DOM.
    return Promise.resolve({
      data: { data: [{ ...subscriptionView(), url: FULL_URL, secret: SECRET }], next_cursor: null },
    });
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  routeGets([]);
});

describe('FR-013 redacted, scoped, bounded lists', () => {
  it('requests the list with the school scope and a page size of at most 100', async () => {
    renderWithClient(<WebhooksView />);
    await screen.findByTestId('webhook-row');
    const [path, config] = api.get.mock.calls[0];
    expect(path).toBe('/integrations/webhooks');
    expect(config.params.organization_id).toBe(ORG_ID);
    expect(config.params.limit).toBeGreaterThanOrEqual(1);
    expect(config.params.limit).toBeLessThanOrEqual(100);
  });

  it('shows the destination host and never the full URL, path, query or secret', async () => {
    renderWithClient(<WebhooksView />);
    const row = await screen.findByTestId('webhook-row');
    expect(within(row).getByText('hooks.example.org')).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('/private/path');
    expect(document.body.textContent).not.toContain('token=abc123');
    expect(document.body.innerHTML).not.toContain(SECRET);
  });

  it('shows status as text, events and key age', async () => {
    renderWithClient(<WebhooksView />);
    const row = await screen.findByTestId('webhook-row');
    expect(within(row).getByText('Active')).toBeInTheDocument();
    expect(within(row).getByText('attendance.marked')).toBeInTheDocument();
    expect(within(row).getByText(/day|today/i)).toBeInTheDocument();
  });

  it('shows the empty state when the school has no webhooks', async () => {
    api.get.mockResolvedValue({ data: { data: [], next_cursor: null } });
    renderWithClient(<WebhooksView />);
    expect(await screen.findByText('No webhooks configured')).toBeInTheDocument();
  });

  it('shows delivery history without payloads and with the indeterminate flag', async () => {
    routeGets([
      { ...deliveryRow(), payload: LEAKED_PAYLOAD, body: LEAKED_PAYLOAD },
      deliveryRow({
        delivery_id: '66666666-6666-4666-8666-666666666666',
        status: 'PENDING',
        status_class: null,
        indeterminate: true,
        latency_ms: null,
        attempt: 1,
      }),
    ]);
    renderWithClient(<WebhooksView />);
    await screen.findByTestId('webhook-row');
    fireEvent.click(screen.getByRole('button', { name: /view deliveries/i }));
    const dialog = await screen.findByRole('dialog', { name: /deliveries to hooks\.example\.org/i });
    const rows = await within(dialog).findAllByTestId('webhook-delivery-row');
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText('5xx')).toBeInTheDocument();
    expect(within(rows[0]).getByText('812 ms')).toBeInTheDocument();
    expect(within(rows[1]).getByText(/yes \(outcome unknown\)/i)).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('Leaky Payload');
    expect(document.body.textContent).not.toContain('student_name');

    const [path, config] = api.get.mock.calls.find(([p]) => String(p).endsWith('/deliveries'))!;
    expect(path).toBe(`/integrations/webhooks/${SUB_ID}/deliveries`);
    expect(config.params.organization_id).toBe(ORG_ID);
    expect(config.params.limit).toBeLessThanOrEqual(100);
  });

  it('offers replay only for FAILED rows and sends their ids with an intent', async () => {
    const failedId = '44444444-4444-4444-8444-444444444444';
    routeGets([
      deliveryRow({ delivery_id: failedId }),
      deliveryRow({ delivery_id: '77777777-7777-4777-8777-777777777777', status: 'DELIVERED' }),
    ]);
    api.post.mockResolvedValue({ data: { replayed: 1 } });
    renderWithClient(<WebhooksView />);
    await screen.findByTestId('webhook-row');
    fireEvent.click(screen.getByRole('button', { name: /view deliveries/i }));
    const dialog = await screen.findByRole('dialog', { name: /deliveries to/i });
    const boxes = await within(dialog).findAllByRole('checkbox');
    expect(boxes).toHaveLength(1);
    fireEvent.click(boxes[0]);
    fireEvent.click(within(dialog).getByRole('button', { name: /replay selected/i }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [path, body, config] = api.post.mock.calls[0];
    expect(path).toBe(`/integrations/webhooks/${SUB_ID}/deliveries/replay`);
    expect(body).toEqual({ organization_id: ORG_ID, delivery_ids: [failedId], intent_id: expect.any(String) });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await within(dialog).findByText(/1 delivery queued for replay/i)).toBeInTheDocument();
  });
});
