import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, isLoading: false }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const getCurrentTermMock = vi.hoisted(() => vi.fn((..._args: unknown[]) => Promise.resolve<{ id: string; name: string; start_date: string; end_date: string } | null>(null)));
const getAssessmentsMock = vi.hoisted(() => vi.fn((..._args: unknown[]) => Promise.resolve([])));
const getGradeStatsMock = vi.hoisted(() => vi.fn((..._args: unknown[]) => Promise.resolve([])));
const getTotalStudentsMock = vi.hoisted(() => vi.fn((..._args: unknown[]) => Promise.resolve(0)));
const tenantTodayMock = vi.hoisted(() => vi.fn((_timezone?: string) => '2026-08-22'));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' } }),
}));
vi.mock('@/lib/date/tenant-day', () => ({ tenantToday: tenantTodayMock }));

vi.mock('@/lib/api/principal-portal', () => ({
  principalPortalService: {
    getCurrentTerm: (...args: unknown[]) => getCurrentTermMock(...args),
    getTermAssessmentsForRelease: (...args: unknown[]) => getAssessmentsMock(...args),
    getGradeStats: (...args: unknown[]) => getGradeStatsMock(...args),
    getTotalActiveStudents: (...args: unknown[]) => getTotalStudentsMock(...args),
    publishAssessments: vi.fn(() => Promise.resolve({})),
  },
}));

vi.mock('@/pages/principal/gradeReleaseUtils', () => ({
  computeReleaseStats: vi.fn(() => ({ publishedCount: 0, unpublishedCount: 0, totalCount: 0, progressPercent: 0 })),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('date-fns', () => ({ format: vi.fn(() => 'Jan 1, 2024') }));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title, description }: any) => <div data-testid="page-header"><h1>{title}</h1><p>{description}</p></div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <div data-testid="loading-spinner">Loading...</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry: () => void }) => (
    <div data-testid="grade-release-error"><span>{title}</span><button onClick={retry}>Retry grade release reads</button></div>
  ),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ ...props }: any) => <input type="checkbox" data-testid="checkbox" {...props} />
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ ...props }: any) => <div data-testid="progress" {...props} />
}));

import GradeRelease from '@/pages/principal/GradeRelease';

const wrap = (ui: React.ReactElement) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return {
    ...render(<QueryClientProvider client={queryClient}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>),
    queryClient,
  };
};

describe('GradeRelease', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getCurrentTermMock.mockResolvedValue(null);
    getAssessmentsMock.mockResolvedValue([]);
    getGradeStatsMock.mockResolvedValue([]);
    getTotalStudentsMock.mockResolvedValue(0);
  });

  it('threads the tenant day through the current-term call and query identity', async () => {
    getCurrentTermMock.mockClear();
    tenantTodayMock.mockClear();

    const { queryClient } = wrap(<GradeRelease />);

    await waitFor(() => {
      expect(getCurrentTermMock).toHaveBeenCalledWith('t1', '2026-08-22');
    });
    expect(tenantTodayMock).toHaveBeenCalledWith('Africa/Nairobi');
    expect(queryClient.getQueryState(['current-term', 't1', '2026-08-22'])).toBeDefined();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<GradeRelease />);
    expect(container).toBeTruthy();
  });

  it('renders the Grade Release page header', () => {
    const { getByText } = wrap(<GradeRelease />);
    expect(getByText('Grade Release')).toBeTruthy();
  });

  it('renders the Release Grades button', () => {
    const { getByText } = wrap(<GradeRelease />);
    expect(getByText(/Release Grades/)).toBeTruthy();
  });

  it('renders the Release Readiness Checklist card', () => {
    const { getByText } = wrap(<GradeRelease />);
    expect(getByText('Release Readiness Checklist')).toBeTruthy();
  });

  it('renders Term Assessments card', () => {
    const { getByText } = wrap(<GradeRelease />);
    expect(getByText('Term Assessments')).toBeTruthy();
  });

  it('shows checklist items', () => {
    const { getByText } = wrap(<GradeRelease />);
    expect(getByText('Current Term Set')).toBeTruthy();
    expect(getByText('Assessments Created')).toBeTruthy();
    expect(getByText('Grades Entered')).toBeTruthy();
    expect(getByText('Active Students')).toBeTruthy();
  });

  it('shows empty assessments alert when no assessments', () => {
    const { getByText } = wrap(<GradeRelease />);
    expect(getByText(/No assessments found/)).toBeTruthy();
  });

  it('renders release progress section', () => {
    const { getByText } = wrap(<GradeRelease />);
    expect(getByText('Release Progress')).toBeTruthy();
  });

  it.each([
    ['current term', getCurrentTermMock, false],
    ['grade stats', getGradeStatsMock, true],
    ['active-student count', getTotalStudentsMock, false],
  ])('INV-TRUTH-001: renders a %s rejection before zero release figures', async (_label, failingRead, needsTerm) => {
    if (needsTerm) getCurrentTermMock.mockResolvedValue({ id: 'term-1', name: 'Term 1', start_date: '2026-01-01', end_date: '2026-04-01' });
    failingRead.mockRejectedValueOnce(new Error('release read unavailable'));

    const { findByTestId, queryByText } = wrap(<GradeRelease />);
    expect(await findByTestId('grade-release-error')).toHaveTextContent('Failed to load grade release data');
    expect(queryByText('0/0 Released')).not.toBeInTheDocument();
  });
});
