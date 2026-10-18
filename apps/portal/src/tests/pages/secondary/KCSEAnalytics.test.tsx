import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, user: { id: 'u1' } }),
}));

vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: vi.fn().mockResolvedValue({ data: null }) },
}));

// Drives the page's ONLY data source, so each test states exactly what the
// tenant's kcse_results feed returned.
const kcse = vi.hoisted(() => ({
  state: { data: null as unknown, isLoading: false, error: null as unknown },
}));

vi.mock('@tanstack/react-query', async () => {
  const actual = await vi.importActual('@tanstack/react-query');
  return {
    ...(actual as object),
    useQuery: vi.fn(() => ({ ...kcse.state, refetch: vi.fn() })),
    useMutation: vi.fn(() => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, reset: vi.fn() })),
    useQueryClient: vi.fn(() => ({ invalidateQueries: vi.fn() })),
  };
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ ...props }: any) => <div data-testid="selectvalue" {...props} />,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>,
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <div data-testid="loadingspinner" />,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>,
}));

vi.mock('@/components/shared/EmptyState', () => ({
  EmptyState: ({ ...props }: any) => <div data-testid="emptystate" {...props} />,
}));

vi.mock('./KCSEGradeDistribution', () => ({
  KCSEGradeDistribution: () => <div data-testid="kcsegradedistribution" />,
}));

vi.mock('@/pages/secondary/KCSEGradeDistribution', () => ({
  KCSEGradeDistribution: () => <div data-testid="kcsegradedistribution" />,
}));

import KCSEAnalytics from '@/pages/secondary/KCSEAnalytics';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const dataFor = (trend: Array<{ year: string; mean: number }>) => ({
  totalCandidates: 10,
  meanScore: 60,
  meanGrade: 'B',
  universityQualified: 5,
  collegeQualified: 2,
  topScore: 'A',
  improvement: '+1.0',
  subjectAnalysis: [],
  gradeDistribution: [],
  streamPerformance: [],
  yearlyTrend: trend,
});

describe('KCSEAnalytics', () => {
  beforeEach(() => {
    kcse.state = { data: null, isLoading: false, error: null };
  });

  it('renders without crashing', () => {
    const { container } = wrap(<KCSEAnalytics />);
    expect(container).toBeTruthy();
  });

  /**
   * `kcseStats` was `kcseData || { totalCandidates: 185, meanScore: 62.5, … }`
   * — a whole invented cohort, unreachable only because the render block gates
   * on `kcseData`. One gate change from painting a school's KCSE results.
   */
  it('REGRESSION: shows the empty state, never the 185-candidate demo cohort', () => {
    const { container } = wrap(<KCSEAnalytics />);
    expect(screen.getByTestId('emptystate')).toBeTruthy();
    expect(container.textContent).not.toContain('185');
    expect(container.textContent).not.toContain('62.5');
    expect(container.textContent).not.toContain('A (87 points)');
  });

  /**
   * The trends card asserted "Consistent improvement over 5 years: +8.3 points
   * from 2021 to 2025" as a literal, beneath the tenant's own bars.
   */
  it('REGRESSION: computes the trend claim from the plotted years', () => {
    kcse.state = {
      data: dataFor([
        { year: '2023', mean: 50 },
        { year: '2024', mean: 55.5 },
      ]),
      isLoading: false,
      error: null,
    };
    wrap(<KCSEAnalytics />);
    const callout = screen.getByTestId('kcse-trend-callout');
    expect(callout.textContent).toContain('Improvement over 2 years: +5.5 points from 2023 to 2024');
    expect(document.body.textContent).not.toContain('+8.3');
    expect(document.body.textContent).not.toContain('over 5 years');
  });

  it('REGRESSION: calls a decline a decline', () => {
    kcse.state = {
      data: dataFor([
        { year: '2022', mean: 60 },
        { year: '2023', mean: 58 },
        { year: '2024', mean: 51.4 },
      ]),
      isLoading: false,
      error: null,
    };
    wrap(<KCSEAnalytics />);
    const callout = screen.getByTestId('kcse-trend-callout');
    expect(callout.textContent).toContain('Decline over 3 years: -8.6 points from 2022 to 2024');
    expect(callout.textContent).not.toContain('Improvement');
  });

  it('says nothing at all when a single year has results', () => {
    kcse.state = {
      data: dataFor([{ year: '2024', mean: 60 }]),
      isLoading: false,
      error: null,
    };
    wrap(<KCSEAnalytics />);
    expect(screen.queryByTestId('kcse-trend-callout')).toBeNull();
  });
});
