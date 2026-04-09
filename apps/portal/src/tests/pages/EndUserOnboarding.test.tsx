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

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: vi.fn()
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
  it('renders without crashing', () => {
    const { container } = wrap(<EndUserOnboarding />);
    expect(container).toBeTruthy();
  });
});
