import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1' }, hasRole: () => false }),
}));

vi.mock('@/lib/production-logger', () => ({ default: { log: vi.fn(), error: vi.fn(), warn: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const analytics = vi.hoisted(() => ({
  funnel: {
    data: { total_started: 120, overall_completion_rate: 78.5, avg_completion_time: 900, step_completion: [] } as any,
    isLoading: false,
    error: null as unknown,
    refetch: vi.fn(),
  },
  engagement: { data: { logins: 45, assignmentSubmissions: 20, period: '30d' } as any, isLoading: false, error: null as unknown, refetch: vi.fn() },
}));

vi.mock('@/hooks/useOnboardingAnalytics', () => ({
  useOnboardingFunnelData: () => analytics.funnel,
  useEngagementMetrics: () => analytics.engagement,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => <div><span>{title}</span><button onClick={retry}>Retry</button></div>,
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title }: any) => <div data-testid="page-header">{title}</div>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value }: any) => <div data-testid="progress" data-value={value} />,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableCell: ({ children }: any) => <td>{children}</td>,
  TableHead: ({ children }: any) => <th>{children}</th>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
}));

vi.mock('@mui/material/Box', () => ({
  default: ({ children, component: C = 'div', ...props }: any) => <C {...props}>{children}</C>,
}));

vi.mock('@mui/material/CircularProgress', () => ({ default: () => <div data-testid="circular-progress" /> }));
vi.mock('@mui/icons-material/PersonAdd', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/TrendingUp', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/Timeline', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/Groups', () => ({ default: () => <span /> }));

import OnboardingAnalytics from '@/pages/analytics/OnboardingAnalytics';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={makeQC()}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('OnboardingAnalytics', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.assign(analytics.funnel, {
      data: { total_started: 120, overall_completion_rate: 78.5, avg_completion_time: 900, step_completion: [] },
      isLoading: false,
      error: null,
    });
    Object.assign(analytics.engagement, { data: { logins: 45, assignmentSubmissions: 20, period: '30d' }, isLoading: false, error: null });
  });

  it('renders page header', () => {
    render(<OnboardingAnalytics />, { wrapper: Wrapper });
    expect(screen.getByText('Onboarding Analytics')).toBeTruthy();
  });

  it('renders stat cards', () => {
    render(<OnboardingAnalytics />, { wrapper: Wrapper });
    expect(screen.getByText('Started Onboarding')).toBeTruthy();
    expect(screen.getByText('Completion Rate')).toBeTruthy();
    expect(screen.getByText('Avg. Completion Time')).toBeTruthy();
    expect(screen.getByText('Tracked Events')).toBeTruthy();
  });

  it('renders the measured engagement summary', () => {
    render(<OnboardingAnalytics />, { wrapper: Wrapper });
    expect(screen.getByText('Login Events')).toBeTruthy();
    expect(screen.getByText('Assignment Submissions')).toBeTruthy();
    expect(screen.getByText('Reporting Window')).toBeTruthy();
  });

  it('renders total started count from data', () => {
    render(<OnboardingAnalytics />, { wrapper: Wrapper });
    expect(screen.getByText('120')).toBeTruthy();
  });

  it('shows empty state when no step_completion data', () => {
    render(<OnboardingAnalytics />, { wrapper: Wrapper });
    expect(screen.getByText('No onboarding data available')).toBeTruthy();
  });

  it('renders onboarding funnel section', () => {
    render(<OnboardingAnalytics />, { wrapper: Wrapper });
    expect(screen.getByText('Onboarding Funnel')).toBeTruthy();
    expect(screen.getByText('Step-by-step completion breakdown')).toBeTruthy();
  });

  it('renders and retries an aggregate read failure instead of zeroed cards', () => {
    analytics.funnel.error = new Error('funnel unavailable');
    render(<OnboardingAnalytics />, { wrapper: Wrapper });

    expect(screen.getByText('Failed to load onboarding analytics')).toBeTruthy();
    expect(screen.queryByText('Started Onboarding')).toBeNull();
    fireEvent.click(screen.getByText('Retry'));
    expect(analytics.funnel.refetch).toHaveBeenCalledTimes(1);
    expect(analytics.engagement.refetch).toHaveBeenCalledTimes(1);
  });
});
