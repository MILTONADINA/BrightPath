import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Mutable mock return so each test drives a distinct hook state. The
// undefined-data case is the one the R16-09 precedence bug suppresses.
const notifState = vi.hoisted(() => ({
  current: {
    notifications: undefined as unknown,
    isLoading: true,
    error: null as Error | null,
    refetch: vi.fn(),
    markAsRead: vi.fn(),
    unreadCount: 0,
  },
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useSystemNotifications', () => ({
  useSystemNotifications: () => notifState.current,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => (
    <div data-testid="errorstate">
      <p>{title}</p>
      <button type="button" onClick={retry}>Retry</button>
    </div>
  ),
}));

import { SystemNotificationsList } from '@/components/monitoring/SystemNotificationsList';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SystemNotificationsList', () => {
  beforeEach(() => {
    notifState.current = {
      notifications: undefined,
      isLoading: true,
      error: null,
      refetch: vi.fn(),
      markAsRead: vi.fn(),
      unreadCount: 0,
    };
  });

  it('shows only the loading message while notifications load', () => {
    wrap(<SystemNotificationsList />);
    expect(screen.getByText('Loading notifications...')).toBeTruthy();
    expect(screen.queryByText('No notifications')).toBeNull();
  });

  // R16-09 regression: empty-state must render when notifications is
  // undefined, not only when it is an explicit empty array.
  it('renders the empty-state when notifications is undefined (not loading)', () => {
    notifState.current = { ...notifState.current, notifications: undefined, isLoading: false };
    wrap(<SystemNotificationsList />);
    expect(screen.getByText('No notifications')).toBeTruthy();
  });

  it('renders the empty-state when notifications is an empty array', () => {
    notifState.current = { ...notifState.current, notifications: [], isLoading: false };
    wrap(<SystemNotificationsList />);
    expect(screen.getByText('No notifications')).toBeTruthy();
  });

  it('renders a retryable error instead of the empty state when the read fails', () => {
    notifState.current = {
      ...notifState.current,
      notifications: [],
      isLoading: false,
      error: new Error('notifications unavailable'),
    };

    wrap(<SystemNotificationsList />);

    expect(screen.getByText('System notifications unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No notifications')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(notifState.current.refetch).toHaveBeenCalledTimes(1);
  });
});
