import { describe, it, expect, vi, beforeEach } from 'vitest';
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

const mocks = vi.hoisted(() => ({
  useOnboardingFunnelData: vi.fn(),
  useEngagementMetrics: vi.fn(),
  refetchFunnel: vi.fn(),
  refetchEngagement: vi.fn(),
}));

vi.mock('@/hooks/useOnboardingAnalytics', () => ({
  useOnboardingFunnelData: mocks.useOnboardingFunnelData,
  useEngagementMetrics: mocks.useEngagementMetrics,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ retry }: any) => <div data-testid="errorstate"><button onClick={retry}>Retry</button></div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value }: any) => <div data-testid="progress" data-value={value} />
}));

import OnboardingAnalyticsDashboard from '@/pages/analytics/OnboardingAnalyticsDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('OnboardingAnalyticsDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Default: loading spinner path.
    mocks.useOnboardingFunnelData.mockReturnValue({ data: null, isLoading: true, error: null, refetch: mocks.refetchFunnel });
    mocks.useEngagementMetrics.mockReturnValue({ data: null, isLoading: true, error: null, refetch: mocks.refetchEngagement });
  });

  it('requests 30 days of engagement and shows only a progress indicator while loading', () => {
    const { getByRole, queryByTestId } = wrap(<OnboardingAnalyticsDashboard />);
    expect(mocks.useEngagementMetrics).toHaveBeenCalledWith(30);
    expect(mocks.useOnboardingFunnelData).toHaveBeenCalledWith();
    expect(getByRole('progressbar')).toBeInTheDocument();
    expect(queryByTestId('pageheader')).toBeNull();
    expect(queryByTestId('errorstate')).toBeNull();
  });

  it('renders backend rates as-is (percent) and avg time in minutes without scaling ×100', () => {
    // Backend already returns rates as percentages (0-100) and avg time in seconds.
    mocks.useOnboardingFunnelData.mockReturnValue({
      data: {
        total_started: 200,
        overall_completion_rate: 42, // percent, must render 42.0% (not 4200.0%)
        avg_completion_time: 180, // seconds → 3 min
        step_completion: [
          { step_name: 'Step 1', step_order: 1, completed: 50, abandoned: 0, avg_time_spent: 0, conversion_rate: 25 },
        ],
      },
      isLoading: false,
      error: null,
      refetch: mocks.refetchFunnel,
    });
    mocks.useEngagementMetrics.mockReturnValue({ data: { logins: 10, assignmentSubmissions: 5, period: '30d' }, isLoading: false, error: null, refetch: mocks.refetchEngagement });

    wrap(<OnboardingAnalyticsDashboard />);

    // Overall completion: 42.0% (backend value used directly, no ×100).
    expect(screen.getByText('42.0%')).toBeTruthy();
    // Avg time: 180s → 3 min.
    expect(screen.getByText('3 min')).toBeTruthy();
    // Step conversion rate: 25.0% (no ×100).
    expect(screen.getByText('25.0%')).toBeTruthy();
    // Progress bar bound to the raw percent value (0-100 scale).
    expect(screen.getByTestId('progress').getAttribute('data-value')).toBe('25');
  });

  it.each(['funnel', 'engagement'] as const)('keeps a failed %s read distinct from zero onboarding facts and retries both reads', (failedRead) => {
    mocks.useOnboardingFunnelData.mockReturnValue({ data: null, isLoading: false, error: failedRead === 'funnel' ? new Error('funnel unavailable') : null, refetch: mocks.refetchFunnel });
    mocks.useEngagementMetrics.mockReturnValue({ data: null, isLoading: false, error: failedRead === 'engagement' ? new Error('engagement unavailable') : null, refetch: mocks.refetchEngagement });
    wrap(<OnboardingAnalyticsDashboard />);
    expect(screen.getByTestId('errorstate')).toBeTruthy();
    expect(screen.queryByText('Total Started')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(mocks.refetchFunnel).toHaveBeenCalledOnce();
    expect(mocks.refetchEngagement).toHaveBeenCalledOnce();
  });
});
