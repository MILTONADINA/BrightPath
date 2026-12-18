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

const feed = vi.hoisted(() => ({
  limits: [] as number[],
  refetch: vi.fn(),
  state: {
    data: null as null | Array<{ id: string; created_at: string; metadata?: { description?: string }; profiles?: { full_name?: string } }>,
    isLoading: true,
    error: null as Error | null,
  },
}));

vi.mock('@/hooks/useActivityFeed', () => ({
  useActivities: (limit: number) => {
    feed.limits.push(limit);
    return { ...feed.state, refetch: feed.refetch };
  },
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry: () => void }) => (
    <div data-testid="errorstate">{title}<button onClick={retry}>Retry</button></div>
  ),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children, ...props }: any) => <div data-testid="scrollarea" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ children, ...props }: any) => <div data-testid="skeleton" {...props}>{children}</div>
}));

import { RecentActivityCard } from '@/components/dashboard/RecentActivityCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('RecentActivityCard', () => {
  beforeEach(() => {
    feed.limits.length = 0;
    feed.refetch.mockReset();
    feed.state = { data: null, isLoading: true, error: null };
  });

  it('requests the 10 latest activities and shows skeleton rows while loading', () => {
    const { getAllByTestId, queryByText } = wrap(<RecentActivityCard />);
    expect(feed.limits[0]).toBe(10);
    expect(getAllByTestId('skeleton')).toHaveLength(5);
    expect(queryByText('No recent activity')).toBeNull();
  });

  it('shows the no-activity message for an empty feed', () => {
    feed.state = { data: [], isLoading: false, error: null };
    const { getByText } = wrap(<RecentActivityCard />);
    expect(getByText('No recent activity')).toBeInTheDocument();
  });

  it('lists each activity with its description and actor, falling back to Activity/System', () => {
    feed.state = {
      isLoading: false,
      error: null,
      data: [
        { id: 'a1', created_at: new Date().toISOString(), metadata: { description: 'Fee payment recorded' }, profiles: { full_name: 'Grace Bursar' } },
        { id: 'a2', created_at: new Date().toISOString() },
      ],
    };
    const { getByText } = wrap(<RecentActivityCard />);
    expect(getByText('Fee payment recorded')).toBeInTheDocument();
    expect(getByText(/Grace Bursar/)).toBeInTheDocument();
    expect(getByText('Activity')).toBeInTheDocument();
    expect(getByText(/System/)).toBeInTheDocument();
  });

  it('shows a retryable error instead of an empty feed when the read fails', () => {
    feed.state = { data: null, isLoading: false, error: new Error('offline') };
    const { getByTestId, getByText, queryByText } = wrap(<RecentActivityCard />);
    expect(getByTestId('errorstate')).toHaveTextContent('Recent activity unavailable');
    expect(queryByText('No recent activity')).toBeNull();
    fireEvent.click(getByText('Retry'));
    expect(feed.refetch).toHaveBeenCalledTimes(1);
  });
});
