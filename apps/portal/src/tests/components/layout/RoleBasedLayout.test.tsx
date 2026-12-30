import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/components/tenancy-lifecycle/TenantRestrictedBanner', () => ({ TenantRestrictedBanner: () => <div data-testid="tenant-restricted-banner" /> }));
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

describe('RoleBasedLayout', () => {
  it('mounts navigation, one restricted-tenant banner and the routed page inside the main landmark', () => {
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/portal/students']}>
          <Routes>
            <Route element={<RoleBasedLayout />}>
              <Route path="/portal/students" element={<h1>Students page</h1>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', 'main-content');
    expect(main).toHaveAttribute('tabindex', '-1');
    expect(within(main).getByRole('heading', { name: 'Students page' })).toBeInTheDocument();
    expect(screen.getAllByTestId('tenant-restricted-banner')).toHaveLength(1);
    expect(main).toContainElement(screen.getByTestId('tenant-restricted-banner'));
    expect(screen.getByTestId('skiptocontent')).toBeInTheDocument();
    for (const id of ['AppSidebar', 'AppHeader', 'bottomnav', 'pwainstallprompt']) {
      expect(screen.getByTestId(id)).toBeInTheDocument();
      expect(main).not.toContainElement(screen.getByTestId(id));
    }
  });
});
