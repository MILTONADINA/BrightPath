import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const analyticsHooks = vi.hoisted(() => ({
  classComparison: vi.fn(),
  scope: 'organization' as 'organization' | 'tenant',
  riskFailed: false,
  classFailed: false,
  courseFailed: false,
  refetchRisk: vi.fn(),
  refetchClass: vi.fn(),
  refetchCourse: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useAdvancedAnalytics', () => ({
  useAdvancedAnalytics: () => ({
    data: {
      scope: { level: analyticsHooks.scope, organizationId: 'school-a' },
      overview: { averageGPA: 3.5, passRate: 80, topPerformers: 2 },
      studentRankings: [
        { id: 's1', name: 'Ada Mensah', score: 92.5, rank: 1 },
        { id: 's2', name: 'Kofi Diallo', score: 88, rank: 2 },
      ],
    },
    isLoading: false,
    error: null,
  }),
  useStudentsAtRisk: () => ({
    data: analyticsHooks.riskFailed ? undefined : [],
    isError: analyticsHooks.riskFailed,
    refetch: analyticsHooks.refetchRisk,
  }),
  useClassPerformanceComparison: (...args: unknown[]) => {
    analyticsHooks.classComparison(...args);
    return {
      data: analyticsHooks.classFailed ? undefined : [],
      isError: analyticsHooks.classFailed,
      refetch: analyticsHooks.refetchClass,
    };
  },
  useCoursePerformance: () => ({
    data: analyticsHooks.courseFailed ? undefined : [],
    isLoading: false,
    isError: analyticsHooks.courseFailed,
    refetch: analyticsHooks.refetchCourse,
  }),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/analytics/GradeDistributionChart', () => ({
  GradeDistributionChart: (props: any) => <div data-testid="GradeDistributionChart">{props.children || 'GradeDistributionChart'}</div>
}));

vi.mock('@/components/analytics/TrendChart', () => ({
  TrendChart: (props: any) => <div data-testid="TrendChart">{props.children || 'TrendChart'}</div>
}));

vi.mock('@/components/analytics/StudentRankingCard', () => ({
  StudentRankingCard: (props: any) => (
    <div data-testid="StudentRankingCard">
      {props.rankings.map((row: any) => `${row.rank}:${row.name}:${row.score}`).join('|')}
    </div>
  )
}));

vi.mock('@/components/analytics/CoursePerformanceCard', () => ({
  CoursePerformanceCard: (props: any) => (
    <div data-testid="CoursePerformanceCard">
      {props.isError ? 'Course performance unavailable' : 'CoursePerformanceCard'}
    </div>
  ),
}));

import { AcademicAnalytics } from '@/components/analytics/AcademicAnalytics';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AcademicAnalytics', () => {
  beforeEach(() => {
    analyticsHooks.riskFailed = false;
    analyticsHooks.classFailed = false;
    analyticsHooks.courseFailed = false;
  });

  it('renders the server-declared scope and never supplies a school id as academicYearId', () => {
    analyticsHooks.classComparison.mockClear();
    const { container } = wrap(<AcademicAnalytics />);
    expect(container).toBeTruthy();
    expect(screen.getByText('School-wide average')).toBeTruthy();
    expect(analyticsHooks.classComparison).toHaveBeenCalledWith();
  });

  it('keeps partial read failures distinct from measured zero and empty charts', () => {
    analyticsHooks.riskFailed = true;
    analyticsHooks.classFailed = true;
    analyticsHooks.courseFailed = true;
    const { container } = wrap(<AcademicAnalytics />);

    expect(container.textContent).toContain('At-risk students could not be measured.');
    expect(container.textContent).toContain('Class performance is unavailable.');
    expect(container.textContent).toContain('Course performance unavailable');
    expect(container.textContent).toContain('—');
  });

  it('renders the measured top-performer count and ranked students', () => {
    wrap(<AcademicAnalytics />);

    expect(screen.getByText('Students averaging 80% or above')).toBeTruthy();
    expect(screen.getByTestId('StudentRankingCard')).toHaveTextContent(
      '1:Ada Mensah:92.5|2:Kofi Diallo:88',
    );
    const topCard = screen.getByText('Top Performers').closest(
      '[data-testid="card"]',
    );
    expect(topCard).toHaveTextContent('2');
  });
});
