import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';

interface Endpoint { id: string; name: string; url: string; events?: string[]; is_active: boolean; created_at: string }
interface Delivery { id: string; event_type: string; status: string; response_code?: number; attempts: number; created_at: string }

const state = vi.hoisted(() => ({
  webhooks: { webhooks: [] as Endpoint[], isLoading: false, error: null as Error | null, refetch: vi.fn(), updateWebhook: vi.fn() },
  deliveries: { deliveries: [] as Delivery[], isLoading: false, error: null as Error | null, refetch: vi.fn() },
  deliveriesArg: [] as string[],
}));

vi.mock('@/hooks/useWebhooks', () => ({
  useWebhooks: () => state.webhooks,
  useWebhookDeliveries: (id: string) => {
    state.deliveriesArg.push(id);
    return state.deliveries;
  },
}));

import WebhooksDashboard from '@/pages/admin/WebhooksDashboard';

const endpoint: Endpoint = {
  id: 'w1', name: 'Finance sync', url: 'https://erp.example/hook', events: ['invoice.paid', 'invoice.voided'], is_active: true, created_at: '2026-01-01T00:00:00Z',
};

describe('WebhooksDashboard', () => {
  beforeEach(() => {
    state.webhooks = { webhooks: [], isLoading: false, error: null, refetch: vi.fn(), updateWebhook: vi.fn() };
    state.deliveries = { deliveries: [], isLoading: false, error: null, refetch: vi.fn() };
    state.deliveriesArg = [];
  });

  it('shows a progress indicator while endpoints load', () => {
    state.webhooks.isLoading = true;
    render(<WebhooksDashboard />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('shows a retryable error instead of zero counts when endpoints fail to load', () => {
    state.webhooks.error = new Error('down');
    render(<WebhooksDashboard />);
    expect(screen.queryByText('Total Webhooks')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(state.webhooks.refetch).toHaveBeenCalledTimes(1);
  });

  it('shows "No webhooks" and requests no deliveries before an endpoint is chosen', () => {
    render(<WebhooksDashboard />);
    expect(screen.getByText('No webhooks')).toBeInTheDocument();
    expect(state.deliveriesArg.every((id) => id === '')).toBe(true);
    expect(screen.queryByText('Recent Deliveries')).toBeNull();
  });

  it('lists an endpoint and toggles it inactive by id', () => {
    state.webhooks.webhooks = [endpoint];
    render(<WebhooksDashboard />);
    const row = screen.getByRole('row', { name: /Finance sync/ });
    expect(within(row).getByText('https://erp.example/hook')).toBeInTheDocument();
    expect(within(row).getByText('2 events')).toBeInTheDocument();
    const toggle = within(row).getByRole('switch');
    expect(toggle).toBeChecked();
    fireEvent.click(toggle);
    expect(state.webhooks.updateWebhook).toHaveBeenCalledWith({ id: 'w1', is_active: false });
  });

  it('loads deliveries for the chosen endpoint and counts successes and failures', () => {
    state.webhooks.webhooks = [endpoint];
    state.deliveries.deliveries = [
      { id: 'd1', event_type: 'invoice.paid', status: 'success', response_code: 200, attempts: 1, created_at: '2026-03-01T10:00:00Z' },
      { id: 'd2', event_type: 'invoice.voided', status: 'failed', attempts: 3, created_at: '2026-03-01T11:00:00Z' },
    ];
    render(<WebhooksDashboard />);
    fireEvent.click(screen.getByRole('button', { name: 'Deliveries' }));
    expect(state.deliveriesArg[state.deliveriesArg.length - 1]).toBe('w1');
    expect(screen.getByText('2 deliveries')).toBeInTheDocument();
    expect(screen.getByText('Successful').parentElement?.nextElementSibling).toHaveTextContent('1');
    expect(screen.getByText('Failed').parentElement?.nextElementSibling).toHaveTextContent('1');
    const failed = screen.getByRole('row', { name: /invoice\.voided/ });
    expect(within(failed).getByText('-')).toBeInTheDocument();
    expect(within(failed).getByText('3')).toBeInTheDocument();
  });
});
