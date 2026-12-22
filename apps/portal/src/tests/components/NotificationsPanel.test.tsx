import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => np.navigate, useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

const np = vi.hoisted(() => ({ fetchNotifications: vi.fn(), navigate: vi.fn() }));
vi.mock('@/lib/api/notifications', () => ({
  fetchNotifications: np.fetchNotifications,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) => <button onClick={onClick}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children, ...props }: any) => <div data-testid="scrollarea" {...props}>{children}</div>
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: ({ children, ...props }: any) => <div data-testid="separator" {...props}>{children}</div>
}));

vi.mock('@/components/communication/CommunicationDialog', () => ({
  CreateCommunicationDialog: ({ children, ...props }: any) => <div data-testid="createcommunicationdialog" {...props}>{children}</div>
}));

import { NotificationsPanel } from '@/components/NotificationsPanel';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('NotificationsPanel', () => {
  beforeEach(() => {
    np.fetchNotifications.mockReset();
    np.navigate.mockReset();
  });

  it('fetches the 20 latest notifications and shows the empty state with a link to send one', async () => {
    np.fetchNotifications.mockResolvedValue([]);
    const { findByText, getByText } = wrap(<NotificationsPanel />);
    expect(await findByText('No notifications yet')).toBeInTheDocument();
    expect(np.fetchNotifications).toHaveBeenCalledWith(undefined, 20);
    fireEvent.click(getByText('Send New Communication'));
    expect(np.navigate).toHaveBeenCalledWith('/communication');
  });

  it('lists notifications with their title (or "Message") and body and counts them', async () => {
    np.fetchNotifications.mockResolvedValue([
      { id: 'n1', title: 'Fees due', message: 'Term 2 fees due Friday', type: 'sms', is_read: false, action_url: null, created_at: new Date().toISOString(), tenant_id: 't1', user_id: 'u1' },
      { id: 'n2', title: '', message: 'Sports day moved', type: 'email', is_read: true, action_url: null, created_at: new Date().toISOString(), tenant_id: 't1', user_id: 'u1' },
    ]);
    const { findByText, getByText } = wrap(<NotificationsPanel />);
    expect(await findByText('Fees due')).toBeInTheDocument();
    expect(getByText('Term 2 fees due Friday')).toBeInTheDocument();
    expect(getByText('Message')).toBeInTheDocument();
    expect(getByText('Sports day moved')).toBeInTheDocument();
    expect(getByText('2 notifications')).toBeInTheDocument();
  });

  it('shows an unavailable state instead of "No notifications yet" when the read fails', async () => {
    np.fetchNotifications.mockRejectedValue(new Error('offline'));
    const { findByText, queryByText } = wrap(<NotificationsPanel />);
    expect(await findByText('Notifications unavailable')).toBeInTheDocument();
    expect(queryByText('No notifications yet')).toBeNull();
  });
});
