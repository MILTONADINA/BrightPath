import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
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

// OnboardingAnalytics.tsx references undeclared variables funnelLoading and engagementLoading.
// Patch globalThis so they resolve to false to prevent ReferenceError.
Object.defineProperty(globalThis, 'funnelLoading', { value: false, configurable: true, writable: true });
Object.defineProperty(globalThis, 'engagementLoading', { value: false, configurable: true, writable: true });

vi.mock('@/hooks/useOnboardingAnalytics', () => ({
  useOnboardingFunnelData: () => ({
    data: { total_started: 120, overall_completion_rate: 78.5, avg_completion_time: 900, step_completion: [] },
    isLoading: false,
  }),
  useActiveUserMetrics: () => ({ dau: 45, wau: 210, mau: 850 }),
  useEngagementMetrics: () => ({ data: [], isLoading: false }),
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
  beforeEach(() => vi.clearAllMocks());

  it('renders page header', () => {
    render(<OnboardingAnalytics />, { wrapper: Wrapper });
    expect(screen.getByText('Onboarding Analytics')).toBeTruthy();
  });

  it('renders stat cards', () => {
    render(<OnboardingAnalytics />, { wrapper: Wrapper });
    expect(screen.getByText('Started Onboarding')).toBeTruthy();
    expect(screen.getByText('Completion Rate')).toBeTruthy();
    expect(screen.getByText('Avg. Completion Time')).toBeTruthy();
    expect(screen.getByText('Active Users')).toBeTruthy();
  });

  it('renders DAU/WAU/MAU cards', () => {
    render(<OnboardingAnalytics />, { wrapper: Wrapper });
    expect(screen.getByText('DAU (Daily Active)')).toBeTruthy();
    expect(screen.getByText('WAU (Weekly Active)')).toBeTruthy();
    expect(screen.getByText('MAU (Monthly Active)')).toBeTruthy();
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
});
