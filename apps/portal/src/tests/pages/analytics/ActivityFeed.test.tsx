import { beforeEach, describe, it, expect, vi } from 'vitest';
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

const feed = vi.hoisted(() => ({ isLoading: false, error: null as Error | null }));
vi.mock('@/hooks/useActivityFeed', () => ({
  useRecentActivities: () => ({ data: [], isLoading: feed.isLoading, error: feed.error, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  getActivityIcon: vi.fn(),
  getActivityColor: vi.fn()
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

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import ActivityFeed from '@/pages/analytics/ActivityFeed';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ActivityFeed', () => {
  beforeEach(() => {
    feed.isLoading = false;
    feed.error = null;
  });

  it('shows the Activity Feed header, zero counters and the No recent activity empty state', () => {
    wrap(<ActivityFeed />);
    expect(screen.getByTestId('pageheader')).toHaveAttribute('title', 'Activity Feed');
    expect(screen.getByText('Total Activities').closest('[data-testid="card"]')).toHaveTextContent(/^Total Activities0$/);
    expect(screen.getByText('Latest 0 actions')).toBeInTheDocument();
    expect(screen.getByText('No recent activity')).toBeInTheDocument();
    expect(screen.queryByTestId('errorstate')).toBeNull();
  });

  it('shows only a spinner while activities load', () => {
    feed.isLoading = true;
    wrap(<ActivityFeed />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByText('No recent activity')).toBeNull();
  });

  it('shows the ErrorState, not an empty feed, when the activity read fails', () => {
    feed.error = new Error('feed down');
    wrap(<ActivityFeed />);
    expect(screen.getByTestId('errorstate')).toHaveAttribute('title', 'Failed to load');
    expect(screen.queryByText('No recent activity')).toBeNull();
  });
});
