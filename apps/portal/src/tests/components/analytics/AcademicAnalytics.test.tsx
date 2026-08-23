import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const analyticsHooks = vi.hoisted(() => ({
  classComparison: vi.fn(),
  scope: 'organization' as 'organization' | 'tenant',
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
      studentRankings: [],
    },
    isLoading: false,
    error: null,
  }),
  useStudentsAtRisk: () => ({ data: [] }),
  useClassPerformanceComparison: (...args: unknown[]) => {
    analyticsHooks.classComparison(...args);
    return { data: [] };
  },
  useCoursePerformance: () => ({ data: [], isLoading: false }),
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
  StudentRankingCard: (props: any) => <div data-testid="StudentRankingCard">{props.children || 'StudentRankingCard'}</div>
}));

vi.mock('@/components/analytics/CoursePerformanceCard', () => ({
  CoursePerformanceCard: (props: any) => <div data-testid="CoursePerformanceCard">{props.children || 'CoursePerformanceCard'}</div>
}));

import { AcademicAnalytics } from '@/components/analytics/AcademicAnalytics';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AcademicAnalytics', () => {
  it('renders the server-declared scope and never supplies a school id as academicYearId', () => {
    analyticsHooks.classComparison.mockClear();
    const { container } = wrap(<AcademicAnalytics />);
    expect(container).toBeTruthy();
    expect(screen.getByText('School-wide average')).toBeTruthy();
    expect(analyticsHooks.classComparison).toHaveBeenCalledWith();
  });
});
