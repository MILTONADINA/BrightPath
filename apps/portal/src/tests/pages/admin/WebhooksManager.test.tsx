import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const wh = vi.hoisted(() => ({
  webhooks: [] as Array<{ id: string; name: string; url: string; events: string[]; is_active: boolean; created_at: string }>,
  deliveries: [] as Array<{ id: string; event_type: string; status: string; response_code?: number; attempts: number; created_at: string }>,
  error: null as Error | null,
  deliveryArgs: [] as string[],
  updateWebhook: vi.fn(),
}));

vi.mock('@/hooks/useWebhooks', () => ({
  useWebhooks: () => ({ webhooks: wh.webhooks, isLoading: false, error: wh.error, refetch: vi.fn(), updateWebhook: wh.updateWebhook }),
  useWebhookDeliveries: (webhookId: string) => {
    wh.deliveryArgs.push(webhookId);
    return { deliveries: webhookId ? wh.deliveries : [], isLoading: false, error: null, refetch: vi.fn() };
  }
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ error }: { error: Error }) => <div data-testid="errorstate">{error.message}</div>,
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ children, ...props }: any) => <div data-testid="switch" {...props}>{children}</div>
}));

import WebhooksManager from '@/pages/admin/WebhooksManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('WebhooksManager', () => {
  beforeEach(() => {
    wh.webhooks = [];
    wh.deliveries = [];
    wh.error = null;
    wh.deliveryArgs.length = 0;
  });

  it('shows the no-webhooks message and requests no delivery log until a webhook is chosen', () => {
    const { getByText } = wrap(<WebhooksManager />);
    expect(getByText('No webhooks configured')).toBeInTheDocument();
    expect(getByText('0 configured')).toBeInTheDocument();
    expect(wh.deliveryArgs.length).toBeGreaterThan(0);
    expect(wh.deliveryArgs.every((id) => id === '')).toBe(true);
  });

  it('lists endpoints with their first two events and loads the chosen webhook delivery log', () => {
    wh.webhooks = [
      { id: 'w1', name: 'Fees sync', url: 'https://erp.example/hook', events: ['payment.created', 'payment.refunded', 'invoice.created'], is_active: true, created_at: '2026-04-02T08:00:00Z' },
    ];
    wh.deliveries = [{ id: 'd1', event_type: 'payment.created', status: 'failed', response_code: 503, attempts: 3, created_at: '2026-04-03T08:00:00Z' }];
    const { getByText, queryByText } = wrap(<WebhooksManager />);
    expect(getByText('Fees sync')).toBeInTheDocument();
    expect(getByText('https://erp.example/hook')).toBeInTheDocument();
    expect(getByText('payment.refunded')).toBeInTheDocument();
    expect(getByText('+1')).toBeInTheDocument();
    expect(queryByText('invoice.created')).toBeNull();
    expect(queryByText('Delivery History')).toBeNull();

    fireEvent.click(getByText('View Logs'));

    expect(wh.deliveryArgs[wh.deliveryArgs.length - 1]).toBe('w1');
    expect(getByText('Delivery History')).toBeInTheDocument();
    expect(getByText('failed')).toBeInTheDocument();
    expect(getByText('503')).toBeInTheDocument();
  });

  it('shows the error state instead of the endpoint table when webhooks fail to load', () => {
    wh.error = new Error('webhooks unavailable');
    const { getByTestId, queryByText } = wrap(<WebhooksManager />);
    expect(getByTestId('errorstate')).toHaveTextContent('webhooks unavailable');
    expect(queryByText('No webhooks configured')).toBeNull();
  });
});
