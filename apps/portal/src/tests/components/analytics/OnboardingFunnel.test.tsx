import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const funnel = vi.hoisted(() => ({
  data: null as any,
  isLoading: true,
  error: null as unknown,
  refetch: vi.fn(),
}));

vi.mock('@/hooks/useOnboardingAnalytics', () => ({
  useOnboardingFunnelData: () => funnel,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => <div><span>{title}</span><button onClick={retry}>Retry</button></div>,
}));

vi.mock('@/lib/utils/time', () => ({
  formatDuration: vi.fn()
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

import { OnboardingFunnel } from '@/components/analytics/OnboardingFunnel';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('OnboardingFunnel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.assign(funnel, { data: null, isLoading: true, error: null });
  });

  it('renders OnboardingFunnel without crashing', () => {
    const { container } = wrap(<OnboardingFunnel startDate={undefined as any} endDate={undefined as any} />);
    expect(container).toBeTruthy();
  });

  it('renders and retries a failed funnel read instead of returning null', () => {
    Object.assign(funnel, { isLoading: false, error: new Error('funnel unavailable') });

    wrap(<OnboardingFunnel />);

    expect(screen.getByText('Failed to load onboarding funnel')).toBeTruthy();
    fireEvent.click(screen.getByText('Retry'));
    expect(funnel.refetch).toHaveBeenCalledTimes(1);
  });
});
