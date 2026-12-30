import { beforeEach, describe, it, expect, vi } from 'vitest';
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

const feed = vi.hoisted(() => ({
  result: { data: null as unknown, isLoading: true, error: null as Error | null },
  args: vi.fn(),
  refetch: vi.fn(),
}));
vi.mock('@/hooks/useActivityFeed', () => ({
  useActivityPage: (params: unknown) => {
    feed.args(params);
    return { ...feed.result, refetch: feed.refetch };
  },
  getActivityIcon: vi.fn(),
  getActivityColor: vi.fn(),
  formatActivityDescription: (activity: { action: string }) => `did ${activity.action}`,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/avatar', () => ({
  Avatar: ({ children, ...props }: any) => <div data-testid="avatar" {...props}>{children}</div>,
  AvatarFallback: ({ children, ...props }: any) => <div data-testid="avatarfallback" {...props}>{children}</div>,
  AvatarImage: ({ children, ...props }: any) => <div data-testid="avatarimage" {...props}>{children}</div>
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children, ...props }: any) => <div data-testid="scrollarea" {...props}>{children}</div>
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: ({ children, ...props }: any) => <div data-testid="separator" {...props}>{children}</div>
}));

import { ActivityFeed } from '@/components/dashboard/ActivityFeed';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const page = (data: unknown[]) => ({ data, meta: { total: data.length, limit: 50, offset: 0, hasMore: false, categories: [] } });

describe('ActivityFeed', () => {
  beforeEach(() => {
    feed.args.mockClear();
    feed.refetch.mockClear();
    feed.result = { data: null, isLoading: true, error: null };
  });

  it('requests the first 50 activities in all categories and disables Refresh while loading', () => {
    wrap(<ActivityFeed />);
    expect(feed.args).toHaveBeenCalledWith({ limit: 50, category: '' });
    expect(screen.getByText('Recent Activity')).toBeInTheDocument();
    expect(screen.getByLabelText('Refresh')).toHaveAttribute('disabled');
    expect(screen.queryByText('No recent activity')).not.toBeInTheDocument();
  });

  it('shows "No recent activity" for an empty page and Refresh refetches', () => {
    feed.result = { data: page([]), isLoading: false, error: null };
    wrap(<ActivityFeed />);
    expect(screen.getByText('No recent activity')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Refresh'));
    expect(feed.refetch).toHaveBeenCalledTimes(1);
  });

  it('renders each activity with the actor initials, a title-cased type and its description', () => {
    feed.result = {
      data: page([{
        id: 'act-1', type: 'grade_updated', action: 'update', entity_type: 'grade', entity_id: 'g1',
        metadata: null, created_at: '2026-12-01T10:00:00Z', profiles: { full_name: 'Jane Wanjiru', avatar_url: null },
      }]),
      isLoading: false,
      error: null,
    };
    wrap(<ActivityFeed />);
    expect(screen.getByText('JW')).toBeInTheDocument();
    expect(screen.getByText('Grade Updated')).toBeInTheDocument();
    expect(screen.getByText('did update')).toBeInTheDocument();
    expect(screen.queryByText('No recent activity')).not.toBeInTheDocument();
  });

  it('shows the feed outage instead of an empty feed when the read fails', () => {
    feed.result = { data: null, isLoading: false, error: new Error('feed offline') };
    wrap(<ActivityFeed />);
    expect(screen.getByText('Activity feed unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No recent activity')).not.toBeInTheDocument();
  });
});
