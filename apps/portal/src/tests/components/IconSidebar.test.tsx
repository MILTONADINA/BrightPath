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

vi.mock('@/hooks/useCapabilities', () => ({ useCapabilities: () => ({ getHomeRoute: () => '/dashboard', canAccessRoute: () => true, canUseFeature: async () => true, canPerformAction: () => true, capabilities: { routes: [], features: [], actions: [] } }) }));

vi.mock('@/components/ui/tooltip', () => ({
  Tooltip: ({ children, ...props }: any) => <div data-testid="tooltip" {...props}>{children}</div>,
  TooltipContent: ({ children, ...props }: any) => <div data-testid="tooltipcontent" {...props}>{children}</div>,
  TooltipProvider: ({ children, ...props }: any) => <div data-testid="tooltipprovider" {...props}>{children}</div>,
  TooltipTrigger: ({ children, ...props }: any) => <div data-testid="tooltiptrigger" {...props}>{children}</div>
}));

import { IconSidebar } from '@/components/IconSidebar';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('IconSidebar', () => {
  it('renders IconSidebar without crashing', () => {
    const { container } = wrap(<IconSidebar isExpanded={false} setIsExpanded={vi.fn()} />);
    expect(container).toBeTruthy();
  });
});
