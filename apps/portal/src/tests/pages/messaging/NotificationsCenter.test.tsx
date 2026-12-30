import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

// Mapper emits status only as 'read' | 'pending' — mirror that in the fixture.
const mockNotifications = [
  { id: 'n1', subject: 'Read one', body: 'x', channel: 'email', status: 'read', created_at: '2026-01-01T00:00:00Z' },
  { id: 'n2', subject: 'Read two', body: 'y', channel: 'push', status: 'read', created_at: '2026-01-02T00:00:00Z' },
  { id: 'n3', subject: 'Pending one', body: 'z', channel: 'sms', status: 'pending', created_at: '2026-01-03T00:00:00Z' },
];

let mockNotificationsData: unknown[] = [];
let requestedLimit: number | undefined;
vi.mock('@/hooks/useNotifications', () => ({
  useNotifications: (limit: number) => { requestedLimit = limit; return { data: mockNotificationsData, isLoading: false, error: null, refetch: vi.fn() }; },
  useUnreadNotificationsCount: () => ({ data: 1, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useMarkAllNotificationsAsRead: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useDeleteNotification: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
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

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

import NotificationsCenter from '@/pages/messaging/NotificationsCenter';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('NotificationsCenter', () => {
  it('requests the 50 most recent notifications and shows the empty message when there are none', () => {
    mockNotificationsData = [];
    const { getByText } = wrap(<NotificationsCenter />);
    expect(getByText('No notifications')).toBeTruthy();
    expect(requestedLimit).toBe(50);
  });

  it('counts the Read stat from status === "read" (not the dead "sent" value)', () => {
    mockNotificationsData = mockNotifications;
    const { getByText } = wrap(<NotificationsCenter />);
    // Read stat card is titled "Read" and reflects the 2 read notifications.
    expect(getByText('Read (50 most recent)')).toBeTruthy();
    expect(getByText('Pending (50 most recent)')).toBeTruthy();
    // 2 read + 1 pending => the Read count must be non-zero (regression guard).
    const readCard = getByText('Read (50 most recent)').closest('[data-testid="card"]');
    expect(readCard?.textContent).toContain('2');
    const pendingCard = getByText('Pending (50 most recent)').closest('[data-testid="card"]');
    expect(pendingCard?.textContent).toContain('1');
    expect(getByText('Notifications loaded (50 maximum)')).toBeTruthy();
    expect(requestedLimit).toBe(50);
  });
});
