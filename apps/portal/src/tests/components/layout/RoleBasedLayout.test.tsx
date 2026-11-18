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

vi.mock('@/components/tenancy-lifecycle/TenantRestrictedBanner', () => ({ TenantRestrictedBanner: () => null }));
vi.mock('@/components/pwa/PWAInstallPrompt', () => ({
  PWAInstallPrompt: ({ children, ...props }: any) => <div data-testid="pwainstallprompt" {...props}>{children}</div>
}));

vi.mock('@/components/mobile/BottomNav', () => ({
  BottomNav: ({ children, ...props }: any) => <div data-testid="bottomnav" {...props}>{children}</div>
}));

vi.mock('@/components/accessibility/SkipToContent', () => ({
  SkipToContent: ({ children, ...props }: any) => <div data-testid="skiptocontent" {...props}>{children}</div>
}));

vi.mock('@/components/layout/AppSidebar', () => ({
  AppSidebar: (props: any) => <div data-testid="AppSidebar">{props.children || 'AppSidebar'}</div>
}));

vi.mock('@/components/layout/AppHeader', () => ({
  AppHeader: (props: any) => <div data-testid="AppHeader">{props.children || 'AppHeader'}</div>
}));

import { RoleBasedLayout } from '@/components/layout/RoleBasedLayout';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('RoleBasedLayout', () => {
  it('renders RoleBasedLayout without crashing', () => {
    const { container } = wrap(<RoleBasedLayout />);
    expect(container).toBeTruthy();
  });
});
