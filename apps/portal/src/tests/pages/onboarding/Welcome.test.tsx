import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const welcomeMocks = vi.hoisted(() => ({ getUser: vi.fn(), profile: { full_name: 'Test User' } as { full_name: string } | null }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: welcomeMocks.profile }) }));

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
    welcomeMocks.profile = { full_name: 'Test User' };
    welcomeMocks.getUser.mockResolvedValue({
      data: { user: { user_metadata: { full_name: 'Alice Admin' } } }, error: null,
    });
  });

  it('greets the user by the backend profile name and never asks the auth provider for metadata', () => {
    const view = wrap(<OnboardingWelcome />);
    expect(view.getByRole('heading', { level: 1, name: 'Welcome to BrightPath, Test User!' })).toBeInTheDocument();
    expect(view.queryByText(/Alice Admin/)).not.toBeInTheDocument();
    expect(welcomeMocks.getUser).not.toHaveBeenCalled();
  });

  it('keeps the greeting anonymous when the backend profile is unavailable', async () => {
    welcomeMocks.profile = null;
    welcomeMocks.getUser.mockResolvedValueOnce({
      data: { user: null }, error: new Error('auth unavailable'),
    });
    const view = wrap(<OnboardingWelcome />);

    await waitFor(() => expect(welcomeMocks.getUser).not.toHaveBeenCalled());
    expect(view.getByText('Welcome to BrightPath!')).toBeInTheDocument();
    expect(view.queryByText(/Alice Admin/)).not.toBeInTheDocument();
  });
});
