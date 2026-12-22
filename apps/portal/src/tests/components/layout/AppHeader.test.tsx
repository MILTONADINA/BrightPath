import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/api/notifications', () => ({
  fetchUnreadCount: vi.fn()
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/avatar', () => ({
  Avatar: ({ children, ...props }: any) => <div data-testid="avatar" {...props}>{children}</div>,
  AvatarFallback: ({ children, ...props }: any) => <div data-testid="avatarfallback" {...props}>{children}</div>,
  AvatarImage: ({ children, ...props }: any) => <div data-testid="avatarimage" {...props}>{children}</div>
}));

vi.mock('@/components/localization/LanguageSelector', () => ({
  LanguageSelector: ({ children, ...props }: any) => <div data-testid="languageselector" {...props}>{children}</div>
}));

vi.mock('@/components/accessibility/AccessibilityMenu', () => ({
  AccessibilityMenu: ({ children, ...props }: any) => <div data-testid="accessibilitymenu" {...props}>{children}</div>
}));

vi.mock('@/components/pwa/OfflineIndicator', () => ({
  OfflineIndicator: ({ children, ...props }: any) => <div data-testid="offlineindicator" {...props}>{children}</div>
}));

vi.mock('@/components/NotificationsPanel', () => ({
  NotificationsPanel: ({ children, ...props }: any) => <div data-testid="notificationspanel" {...props}>{children}</div>
}));

import { AppHeader } from '@/components/layout/AppHeader';
import { fetchUnreadCount } from '@/lib/api/notifications';

const wrap = (ui: React.ReactElement) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
  );
};

describe('AppHeader', () => {
  beforeEach(() => {
    vi.mocked(fetchUnreadCount).mockReset().mockResolvedValue(0);
  });

  it('caps a large unread count at 9+ on the notifications button', async () => {
    vi.mocked(fetchUnreadCount).mockResolvedValue(12);
    wrap(<AppHeader />);
    const trigger = screen.getByRole('button', { name: 'Open notifications' });
    await waitFor(() => expect(trigger).toHaveTextContent('9+'));
    expect(fetchUnreadCount).toHaveBeenCalledTimes(1);
  });

  it('renders no badge and no literal 0 when the unread count is zero', async () => {
    wrap(<AppHeader />);
    const trigger = screen.getByRole('button', { name: 'Open notifications' });
    await waitFor(() => expect(fetchUnreadCount).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(trigger).toHaveTextContent(/^Notifications$/);
  });

  it('renders an unavailable retry state instead of the same state as a real zero count', async () => {
    vi.mocked(fetchUnreadCount)
      .mockRejectedValueOnce(new Error('notification count unavailable'))
      .mockResolvedValueOnce(0);

    wrap(<AppHeader />);
    const trigger = await screen.findByRole('button', {
      name: 'Notification count unavailable; open notifications and retry',
    });
    expect(screen.getByRole('status')).toHaveTextContent('!');

    fireEvent.click(trigger);
    await waitFor(() => expect(fetchUnreadCount).toHaveBeenCalledTimes(2));
  });
});
