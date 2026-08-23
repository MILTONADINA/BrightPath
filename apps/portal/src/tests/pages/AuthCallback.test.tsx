import { beforeEach, describe, it, expect, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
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

vi.mock('@/integrations/supabase/client', () => ({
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

  it('registers the OAuth session before completing the callback', async () => {
    wrap(<AuthCallback />);

    await waitFor(() => expect(fx.navigate).toHaveBeenCalledWith(
      '/dashboard', { replace: true },
    ));
    expect(fx.post).toHaveBeenCalledTimes(1);
    expect(fx.post).toHaveBeenCalledWith('/auth/session/login');
    expect(fx.post.mock.invocationCallOrder[0]).toBeLessThan(
      fx.fetchUserProfile.mock.invocationCallOrder[0],
    );
  });

  it('does not reject a valid OAuth login when session tracking is unavailable', async () => {
    fx.post.mockRejectedValueOnce(new Error('tracking unavailable'));

    wrap(<AuthCallback />);

    await waitFor(() => expect(fx.navigate).toHaveBeenCalledWith(
      '/dashboard', { replace: true },
    ));
    expect(fx.warn).toHaveBeenCalledWith(
      '[AuthCallback] OAuth session tracking skipped',
      expect.any(Error),
    );
    expect(fx.navigate).not.toHaveBeenCalledWith('/auth', { replace: true });
  });

  it('INV-TRUTH-001: renders authentication failure instead of routing a profile-read outage to signup', async () => {
    vi.useFakeTimers();
    try {
      fx.fetchUserProfile.mockRejectedValueOnce(new Error('profile service unavailable'));
      wrap(<AuthCallback />);

      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(screen.getByText('Authentication Failed')).toBeInTheDocument();
      expect(fx.toast).toHaveBeenCalledWith(expect.objectContaining({
        title: 'Authentication Error',
        variant: 'destructive',
      }));
      expect(fx.navigate).not.toHaveBeenCalledWith('/school-admin/signup', { replace: true });
    } finally {
      vi.clearAllTimers();
      vi.useRealTimers();
    }
  });
});
