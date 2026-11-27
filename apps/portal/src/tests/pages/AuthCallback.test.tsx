import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const fx = vi.hoisted(() => ({
  navigate: vi.fn(),
  toast: vi.fn(),
  getSession: vi.fn(),
  fetchUserProfile: vi.fn(),
  getRoles: vi.fn(),
  post: vi.fn(),
  warn: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => fx.navigate, useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: fx.toast }) }));

vi.mock('@/lib/api/auth', () => ({
  fetchUserProfile: fx.fetchUserProfile,
  getUserRolesForOAuthCallback: fx.getRoles,
}));

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: { auth: { getSession: fx.getSession } },
}));

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { post: fx.post },
}));

vi.mock('@/lib/logging/prod-console', () => ({
  // AuthCallback.tsx uses prodConsole.log/warn/error; mock must expose the
  // same object shape as the real module, not a bare vi.fn().
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: fx.warn, debug: vi.fn(), info: vi.fn() },
}));

import AuthCallback from '@/pages/AuthCallback';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AuthCallback', () => {
  const session = {
    user: { id: 'oauth-user', email: 'oauth@example.com', user_metadata: {} },
  };

  const arrangeSuccessfulCallback = () => {
    fx.getSession.mockResolvedValue({ data: { session }, error: null });
    fx.post.mockResolvedValue({});
    fx.fetchUserProfile.mockResolvedValue({ id: 'oauth-user', tenant_id: 'tenant-1' });
    fx.getRoles.mockResolvedValue([{ role: 'admin' }]);
  };

  beforeEach(() => {
    vi.clearAllMocks();
    arrangeSuccessfulCallback();
  });

  it('renders without crashing', async () => {
    const { container } = wrap(<AuthCallback />);
    expect(container).toBeTruthy();
    await waitFor(() => expect(fx.navigate).toHaveBeenCalled());
  });

  it('rejects the disabled OAuth callback without reading or registering a provider session', async () => {
    wrap(<AuthCallback />);

    await waitFor(() => expect(fx.navigate).toHaveBeenCalledWith(
      '/auth', { replace: true },
    ));
    expect(fx.post).not.toHaveBeenCalled();
    expect(fx.getSession).not.toHaveBeenCalled();
    expect(fx.fetchUserProfile).not.toHaveBeenCalled();
    expect(fx.getRoles).not.toHaveBeenCalled();
  });

  it('does not attempt unavailable session tracking for a disabled OAuth callback', async () => {
    fx.post.mockRejectedValueOnce(new Error('tracking unavailable'));

    wrap(<AuthCallback />);

    await waitFor(() => expect(fx.navigate).toHaveBeenCalledWith(
      '/auth', { replace: true },
    ));
    expect(fx.warn).not.toHaveBeenCalled();
    expect(fx.post).not.toHaveBeenCalled();
    expect(fx.navigate).not.toHaveBeenCalledWith('/dashboard', { replace: true });
  });

  it('strips callback credentials and explains the disabled option without routing to signup', async () => {
    window.history.replaceState({}, '', '/auth/callback?code=callback-canary#access_token=fragment-canary');
    fx.fetchUserProfile.mockRejectedValueOnce(new Error('profile service unavailable'));
    wrap(<AuthCallback />);

    expect(screen.getByText('This sign-in option is not available')).toBeInTheDocument();
    expect(window.location.search).toBe('');
    expect(window.location.hash).toBe('');
    await waitFor(() => expect(fx.navigate).toHaveBeenCalledExactlyOnceWith('/auth', { replace: true }));
    expect(fx.fetchUserProfile).not.toHaveBeenCalled();
    expect(fx.toast).not.toHaveBeenCalled();
    expect(fx.navigate).not.toHaveBeenCalledWith('/school-admin/signup', { replace: true });
  });
});
