import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));

vi.mock('@/hooks/useCapabilities', () => ({ useCapabilities: () => ({ getHomeRoute: () => '/dashboard', canAccessRoute: () => true, canUseFeature: async () => true, canPerformAction: () => true, capabilities: { routes: [], features: [], actions: [] } }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useOnboardingStatus', () => ({
  useOnboardingStatus: () => ({ data: null, isLoading: true, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/lib/api/profile', () => ({
  fetchPasswordChangeStatus: vi.fn()
}));

vi.mock('@/lib/auth/securityAuditLogger', () => ({
  logUnauthorizedAccess: vi.fn()
}));

vi.mock('@/components/auth/EmailVerificationGate', () => ({
  EmailVerificationGate: ({ children, ...props }: any) => <div data-testid="emailverificationgate" {...props}>{children}</div>
}));

vi.mock('@/components/auth/SetupWizard', () => ({
  SetupWizard: ({ children, ...props }: any) => <div data-testid="setupwizard" {...props}>{children}</div>
}));

vi.mock('@/components/auth/ChangePasswordPrompt', () => ({
  ChangePasswordPrompt: ({ children, ...props }: any) => <div data-testid="changepasswordprompt" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

import { ProtectedRoute } from '@/components/ProtectedRoute';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ProtectedRoute', () => {
  it('renders ProtectedRoute without crashing', () => {
    const { container } = wrap(<ProtectedRoute requiredRole={undefined as any} allowedRoles={undefined as any} />);
    expect(container).toBeTruthy();
  });
});
