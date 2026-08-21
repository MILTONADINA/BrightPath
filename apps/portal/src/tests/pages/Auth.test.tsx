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

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useAuthRedirect', () => ({
  useAuthRedirect: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/lib/auth/usernameAuth', () => ({
  loginWithUsernameOrEmail: vi.fn()
}));

vi.mock('@/components/auth/PasswordInput', () => ({
  PasswordInput: ({ children, ...props }: any) => <div data-testid="passwordinput" {...props}>{children}</div>
}));

vi.mock('@/components/auth/SocialLoginButtons', () => ({
  SocialLoginButtons: ({ children, ...props }: any) => <div data-testid="socialloginbuttons" {...props}>{children}</div>
}));

vi.mock('@/pages/PasswordResetForm', () => ({
  PasswordResetForm: (props: any) => <div data-testid="PasswordResetForm">{props.children || 'PasswordResetForm'}</div>,
  RedirectMessage: (props: any) => <div data-testid="RedirectMessage">{props.children || 'RedirectMessage'}</div>
}));

import Auth from '@/pages/Auth';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('Auth', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<Auth />);
    expect(container).toBeTruthy();
  });
});
