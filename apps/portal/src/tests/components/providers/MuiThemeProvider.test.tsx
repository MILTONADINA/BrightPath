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

vi.mock('@/components/theme-provider', () => ({
  useTheme: () => ({ data: null, isLoading: true, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn(), isRunning: false, startTour: vi.fn(), steps: [], currentStep: 0, setCurrentStep: vi.fn(), isActive: false })
}));

vi.mock('@/components/ui/sonner', () => ({
  ToastInitializer: ({ children, ...props }: any) => <div data-testid="toastinitializer" {...props}>{children}</div>
}));

import MuiThemeProvider from '@/components/providers/MuiThemeProvider';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('MuiThemeProvider', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<MuiThemeProvider><span>content</span></MuiThemeProvider>);
    expect(container).toBeTruthy();
  });
});
