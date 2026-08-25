import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const welcomeMocks = vi.hoisted(() => ({ getUser: vi.fn() }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: { auth: { getUser: welcomeMocks.getUser } },
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

import OnboardingWelcome from '@/pages/onboarding/Welcome';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('OnboardingWelcome', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    welcomeMocks.getUser.mockResolvedValue({
      data: { user: { user_metadata: { full_name: 'Alice Admin' } } }, error: null,
    });
  });

  it('renders without crashing', () => {
    const { container } = wrap(<OnboardingWelcome />);
    expect(container).toBeTruthy();
  });

  it('keeps the greeting anonymous when getUser resolves an error', async () => {
    welcomeMocks.getUser.mockResolvedValueOnce({
      data: { user: null }, error: new Error('auth unavailable'),
    });
    const view = wrap(<OnboardingWelcome />);

    await waitFor(() => expect(welcomeMocks.getUser).toHaveBeenCalledOnce());
    expect(view.getByText('Welcome to BrightPath!')).toBeInTheDocument();
    expect(view.queryByText(/Alice Admin/)).not.toBeInTheDocument();
  });
});
