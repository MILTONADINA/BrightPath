import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const systemState = vi.hoisted(() => ({
  current: {
    notifications: [] as unknown[],
    isLoading: false,
    error: null as Error | null,
    refetch: vi.fn(),
    markAsRead: vi.fn(),
    unreadCount: 0,
  },
}));

vi.mock('@/hooks/useSystemNotifications', () => ({
  useSystemNotifications: () => systemState.current,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => (
    <div data-testid="errorstate">
      <p>{title}</p>
      <button type="button" onClick={retry}>Retry</button>
    </div>
  ),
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

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

import SystemNotificationsDashboard from '@/pages/admin/SystemNotificationsDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SystemNotificationsDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    systemState.current.notifications = [];
    systemState.current.isLoading = false;
    systemState.current.error = null;
    systemState.current.unreadCount = 0;
  });

  it('shows "No notifications" with zero totals when the feed is empty', () => {
    wrap(<SystemNotificationsDashboard />);
    expect(screen.getByText('No notifications')).toBeInTheDocument();
    expect(screen.getByText('0 notifications')).toBeInTheDocument();
  });

  it('counts urgent/error notifications and marks an unread one as read by id', () => {
    systemState.current.notifications = [
      { id: 'n1', title: 'Disk almost full', message: 'Storage at 95%', notification_type: 'error', priority: 'urgent', is_read: false, created_at: '2026-03-04T10:00:00Z' },
      { id: 'n2', title: 'Backup done', message: 'Nightly backup', notification_type: 'info', priority: 'low', is_read: true, created_at: '2026-03-04T02:00:00Z' },
    ];
    systemState.current.unreadCount = 1;
    wrap(<SystemNotificationsDashboard />);
    const stat = (t: string) =>
      screen.getAllByTestId('cardtitle').find((el) => el.textContent === t)?.parentElement?.nextElementSibling?.textContent;
    expect(stat('Total')).toBe('2');
    expect(stat('Unread')).toBe('1');
    expect(stat('Urgent')).toBe('1');
    expect(stat('Errors')).toBe('1');
    expect(screen.getByText('Storage at 95%')).toBeInTheDocument();
    const readButtons = screen.getAllByText('Read');
    expect(readButtons).toHaveLength(1);
    fireEvent.click(readButtons[0]);
    expect(systemState.current.markAsRead).toHaveBeenCalledWith('n1');
  });

  it('renders a retryable error before zero notification counts when the read fails', () => {
    systemState.current.error = new Error('system notifications unavailable');

    wrap(<SystemNotificationsDashboard />);

    expect(screen.getByText('Failed to load')).toBeInTheDocument();
    expect(screen.queryByText('No notifications')).not.toBeInTheDocument();
    expect(screen.queryByText('Total')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(systemState.current.refetch).toHaveBeenCalledTimes(1);
  });
});
