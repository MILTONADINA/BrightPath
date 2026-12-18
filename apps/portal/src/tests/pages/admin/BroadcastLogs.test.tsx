import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const broadcastState = vi.hoisted(() => ({ logs: [] as any[] }));
vi.mock('@/hooks/useBroadcastLogs', () => ({
  useBroadcastLogs: () => ({ logs: broadcastState.logs, isLoading: false, error: null })
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

import BroadcastLogs from '@/pages/admin/BroadcastLogs';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('BroadcastLogs', () => {
  it('shows "No broadcasts yet" and no error when there are no broadcast logs', () => {
    broadcastState.logs = [];
    const { getByText, queryByTestId } = wrap(<BroadcastLogs />);
    expect(getByText('No broadcasts yet')).toBeInTheDocument();
    expect(queryByTestId('errorstate')).toBeNull();
  });

  it('scopes the delivery rate to the newest 50 broadcasts (INV-TRUTH-004)', () => {
    broadcastState.logs = [{
      id: 'b1', subject: 'Update', broadcast_type: 'single_tenant', channels: ['sms'],
      recipient_count: 10, sent_count: 10, delivered_count: 8, failed_count: 2,
      sent_at: '2026-01-01T00:00:00.000Z', created_at: '2026-01-01T00:00:00.000Z',
    }];
    wrap(<BroadcastLogs />);
    const rateCard = screen.getByText('Delivery rate (50 most recent broadcasts)').closest('[data-testid="card"]');
    expect(rateCard).toHaveTextContent('80%');
    expect(screen.getByText('Broadcasts loaded (50 maximum)')).toBeInTheDocument();
    expect(screen.getByText('1 most recent broadcasts shown (50 maximum)')).toBeInTheDocument();
  });
});
