import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', school_id: 's1', full_name: 'Test User' }, roles: [{ role: 'parent' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useStudents', () => ({
  useChildrenForParent: () => ({ data: [], isLoading: false })
}));

vi.mock('@/hooks/useAdvancedAnalytics', () => ({
  usePerformanceTrends: () => ({ data: undefined })
}));

vi.mock('@/hooks/useNotifications', () => ({
  useSendReportCardEmail: () => ({ mutateAsync: vi.fn(), isPending: false })
}));

vi.mock('@/lib/api/student-portal', () => ({
  studentPortalService: {
    getTerms: vi.fn().mockResolvedValue([]),
    getStudentGrades: vi.fn().mockResolvedValue([])
  }
}));

vi.mock('@/pages/parent/useReportCardGenerator', () => ({
  useReportCardGenerator: () => ({ generateReportCard: vi.fn() })
}));

// The page letters averages from the school's own bands; keep the read
// deterministic (see parent-grade-letters.test.tsx for the behaviour itself).
vi.mock('@/lib/api/grades', () => ({
  fetchEffectiveGradeScale: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ ...props }: any) => <div data-testid="progress" {...props} />
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title }: any) => <div data-testid="pageheader">{title}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <div data-testid="loadingspinner" />
}));

vi.mock('@/components/analytics/TrendChart', () => ({
  TrendChart: () => <div data-testid="trendchart" />
}));

vi.mock('@/components/parent/ReportCardEmailDialog', () => ({
  ReportCardEmailDialog: (props: any) => <div data-testid="ReportCardEmailDialog">{props.children}</div>
}));

vi.mock('@/components/parent/GradesSummary', () => ({
  GradesSummary: () => <div data-testid="GradesSummary" />,
  computeSubjectPerformance: () => [],
  calculateLetterGrade: () => 'A'
}));

import ParentGrades from '@/pages/parent/ParentGrades';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ParentGrades', () => {
  it('shows a spinner while terms load, fetches the tenant\'s terms, then the View Grades page', async () => {
    const { studentPortalService } = await import('@/lib/api/student-portal');
    vi.mocked(studentPortalService.getTerms).mockClear();
    const { getByTestId, queryByTestId, findByText } = wrap(<ParentGrades />);
    expect(getByTestId('loadingspinner')).toBeTruthy();
    expect(queryByTestId('pageheader')).toBeNull();
    expect(await findByText('View Grades')).toBeTruthy();
    expect(studentPortalService.getTerms).toHaveBeenCalledExactlyOnceWith('t1');
    expect(queryByTestId('loadingspinner')).toBeNull();
  });

  it('shows the page header', () => {
    const { getByTestId } = wrap(<ParentGrades />);
    expect(getByTestId('pageheader')).toBeTruthy();
  });

  it('shows View Grades title', () => {
    const { getByText } = wrap(<ParentGrades />);
    expect(getByText('View Grades')).toBeTruthy();
  });

  it('renders the email dialog component', () => {
    const { getByTestId } = wrap(<ParentGrades />);
    expect(getByTestId('ReportCardEmailDialog')).toBeTruthy();
  });
});
