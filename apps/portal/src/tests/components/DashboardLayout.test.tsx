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

vi.mock('@/hooks/useMobile', () => ({
  useIsMobile: () => ({ data: null, isLoading: true, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/contexts/ColorModeContext', () => ({
  useColorModeSafe: () => ({ data: null, isLoading: true, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/lib/api/notifications', () => ({
  fetchUnreadCount: vi.fn()
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/NotificationsPanel', () => ({
  NotificationsPanel: ({ children, ...props }: any) => <div data-testid="notificationspanel" {...props}>{children}</div>
}));

vi.mock('@/components/mobile/BottomNav', () => ({
  BottomNav: ({ children, ...props }: any) => <div data-testid="bottomnav" {...props}>{children}</div>
}));

vi.mock('@/components/accessibility/SkipToContent', () => ({
  SkipToContent: ({ children, ...props }: any) => <div data-testid="skiptocontent" {...props}>{children}</div>
}));

vi.mock('@/components/localization/LanguageSelector', () => ({
  LanguageSelector: (props: any) => <div data-testid="LanguageSelector">{props.children || 'LanguageSelector'}</div>
}));

vi.mock('@/components/accessibility/AccessibilityMenu', () => ({
  AccessibilityMenu: (props: any) => <div data-testid="AccessibilityMenu">{props.children || 'AccessibilityMenu'}</div>
}));

vi.mock('@/components/pwa/OfflineIndicator', () => ({
  OfflineIndicator: (props: any) => <div data-testid="OfflineIndicator">{props.children || 'OfflineIndicator'}</div>
}));

vi.mock('@/components/pwa/PWAInstallPrompt', () => ({
  PWAInstallPrompt: (props: any) => <div data-testid="PWAInstallPrompt">{props.children || 'PWAInstallPrompt'}</div>
}));

vi.mock('@/components/FloatingMenu', () => ({
  FloatingMenu: (props: any) => <div data-testid="FloatingMenu">{props.children || 'FloatingMenu'}</div>
}));

vi.mock('@/components/IconSidebar', () => ({
  IconSidebar: (props: any) => <div data-testid="IconSidebar">{props.children || 'IconSidebar'}</div>
}));

import { DashboardLayout } from '@/components/DashboardLayout';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('DashboardLayout', () => {
  it('renders DashboardLayout without crashing', () => {
    const { container } = wrap(<DashboardLayout><span>content</span></DashboardLayout>);
    expect(container).toBeTruthy();
  });
});
