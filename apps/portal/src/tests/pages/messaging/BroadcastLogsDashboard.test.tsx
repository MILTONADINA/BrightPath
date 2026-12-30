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

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

import BroadcastLogsDashboard from '@/pages/messaging/BroadcastLogsDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('BroadcastLogsDashboard', () => {
  it('shows the no-broadcasts empty state when the log window is empty', () => {
    broadcastState.logs = [];
    wrap(<BroadcastLogsDashboard />);
    expect(screen.getByText('No broadcasts')).toBeInTheDocument();
    expect(screen.queryByTestId('errorstate')).toBeNull();
  });

  it('labels aggregates as the capped 50-broadcast window (INV-TRUTH-004)', () => {
    broadcastState.logs = [{
      id: 'b1', subject: 'Update', broadcast_type: 'single_tenant', channels: ['sms'],
      recipient_count: 10, sent_count: 8, delivered_count: 7, failed_count: 1,
      created_at: '2026-01-01T00:00:00.000Z',
    }];
    wrap(<BroadcastLogsDashboard />);
    expect(screen.getByText('Broadcasts loaded (50 maximum)')).toBeInTheDocument();
    expect(screen.getByText('Sent (50 most recent broadcasts)')).toBeInTheDocument();
    expect(screen.getByText('Delivered (50 most recent broadcasts)')).toBeInTheDocument();
    expect(screen.getByText('Failed (50 most recent broadcasts)')).toBeInTheDocument();
    expect(screen.getByText('Showing 1 rows from 1 loaded broadcasts (50 maximum)')).toBeInTheDocument();
  });
});
