import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const onboardingMocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  getUser: vi.fn(),
  get: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => onboardingMocks.navigate, useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: onboardingMocks.get }
}));

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: { auth: { getUser: onboardingMocks.getUser } }
}));

vi.mock('@/components/onboarding/OnboardingFlow', () => ({
  OnboardingFlow: ({ children, ...props }: any) => <div data-testid="onboardingflow" {...props}>{children}</div>
}));

vi.mock('@/components/onboarding/steps/user/ActivationStep', () => ({
  ActivationStep: ({ children, ...props }: any) => <div data-testid="activationstep" {...props}>{children}</div>
}));

vi.mock('@/components/onboarding/steps/user/IdentityStep', () => ({
  IdentityStep: ({ children, ...props }: any) => <div data-testid="identitystep" {...props}>{children}</div>
}));

vi.mock('@/components/onboarding/steps/user/ProfileStep', () => ({
  ProfileStep: ({ children, ...props }: any) => <div data-testid="profilestep" {...props}>{children}</div>
}));

vi.mock('@/components/onboarding/steps/user/ConsentStep', () => ({
  ConsentStep: ({ children, ...props }: any) => <div data-testid="consentstep" {...props}>{children}</div>
}));

vi.mock('@/components/onboarding/steps/user/PreferencesStep', () => ({
  PreferencesStep: ({ children, ...props }: any) => <div data-testid="preferencesstep" {...props}>{children}</div>
}));

vi.mock('@/components/onboarding/steps/user/TourStep', () => ({
  TourStep: ({ children, ...props }: any) => <div data-testid="tourstep" {...props}>{children}</div>
}));

import EndUserOnboarding from '@/pages/EndUserOnboarding';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('EndUserOnboarding', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    onboardingMocks.getUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });
    onboardingMocks.get.mockResolvedValue({ data: { data: [], meta: { total: 0, limit: 20, hasMore: false, nextCursor: null } } });
  });

  it('renders without crashing', () => {
    const { container } = wrap(<EndUserOnboarding />);
    expect(container).toBeTruthy();
  });

  it('redirects a completed end-user row from the status array', async () => {
    // GET /onboarding/state is a cursor page: { data: rows, meta }.
    onboardingMocks.get.mockResolvedValueOnce({
      data: {
        data: [
          { persona: 'school_admin', completed_at: null },
          { persona: 'end_user', completed_at: '2026-07-31T12:00:00.000Z' },
        ],
        meta: { total: 2, limit: 20, hasMore: false, nextCursor: null },
      },
    });

    wrap(<EndUserOnboarding />);

    await waitFor(() => expect(onboardingMocks.navigate).toHaveBeenCalledWith(
      '/dashboard',
      { replace: true },
    ));
  });

  it('fails closed to auth when getUser resolves an error', async () => {
    onboardingMocks.getUser.mockResolvedValueOnce({
      data: { user: null }, error: new Error('auth unavailable'),
    });
    const view = wrap(<EndUserOnboarding />);

    await waitFor(() => expect(onboardingMocks.navigate).toHaveBeenCalledWith('/auth'));
    expect(view.queryByTestId('onboardingflow')).not.toBeInTheDocument();
  });
});
