import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const createWebhook = vi.fn();
const deleteWebhook = vi.fn();
let mockState: { webhooks: unknown; isLoading: boolean } = { webhooks: [], isLoading: false };

vi.mock('@/hooks/useWebhooks', () => ({
  useWebhooks: () => ({
    webhooks: mockState.webhooks,
    isLoading: mockState.isLoading,
    error: null,
    isError: false,
    createWebhook,
    updateWebhook: vi.fn(),
    deleteWebhook,
  }),
}));

import { WebhooksTab } from '@/components/integrations/WebhooksTab';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>,
  );
};

const sampleWebhook = {
  id: 'wh1',
  tenant_id: 't1',
  name: 'My Hook',
  url: 'https://example.com/hook',
  events: ['student.created'],
  is_active: true,
  retry_config: { max_retries: 3, backoff_multiplier: 2 },
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

describe('WebhooksTab', () => {
  beforeEach(() => {
    createWebhook.mockClear();
    deleteWebhook.mockClear();
    mockState = { webhooks: [], isLoading: false };
  });

  it('renders WebhooksTab without crashing', () => {
    const { container } = wrap(<WebhooksTab />);
    expect(container).toBeTruthy();
  });

  it('opens the create dialog and submits a webhook', () => {
    wrap(<WebhooksTab />);
    fireEvent.click(screen.getByText('Add Webhook'));

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'CI Hook' } });
    fireEvent.change(screen.getByLabelText('Endpoint URL'), {
      target: { value: 'https://ci.example.com/hook' },
    });
    // select an event
    fireEvent.click(screen.getByText('grade.published'));
    fireEvent.click(screen.getByText('Create Webhook'));

    expect(createWebhook).toHaveBeenCalledTimes(1);
    expect(createWebhook).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'CI Hook',
        url: 'https://ci.example.com/hook',
        events: ['grade.published'],
      }),
    );
  });

  it('confirms and deletes a webhook', () => {
    mockState = { webhooks: [sampleWebhook], isLoading: false };
    wrap(<WebhooksTab />);

    fireEvent.click(screen.getByLabelText('Delete webhook My Hook'));
    // confirmation dialog appears
    fireEvent.click(screen.getByText('Delete'));

    expect(deleteWebhook).toHaveBeenCalledWith('wh1');
  });
});
