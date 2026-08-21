import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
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
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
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

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AppHeader', () => {
  it('renders AppHeader without crashing', () => {
    const { container } = wrap(<AppHeader />);
    expect(container).toBeTruthy();
  });
});
