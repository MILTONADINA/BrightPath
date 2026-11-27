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

const mockUseRiskAlerts = vi.fn((..._args: unknown[]) => ({ data: [], isLoading: false, error: null }));
const mockUseStudentRiskScores = vi.fn(() => ({ data: [], isLoading: false }));
const mockBulkCalculate = vi.fn(() => ({ mutate: vi.fn(), isPending: false }));

vi.mock('@/hooks/usePredictiveAnalytics', () => ({
  useStudentRiskScores: () => mockUseStudentRiskScores(),
  useRiskAlerts: (...args: any[]) => mockUseRiskAlerts(...args),
  useBulkCalculateRiskScores: () => mockBulkCalculate(),
  useAcknowledgeAlert: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title }: any) => <div data-testid="error-state">{title}</div>,
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title }: any) => <div data-testid="page-header">{title}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: any) => (
    <button onClick={onClick} disabled={disabled}>{children}</button>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children }: any) => <span data-testid="badge">{children}</span>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableCell: ({ children }: any) => <td>{children}</td>,
  TableHead: ({ children }: any) => <th>{children}</th>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children }: any) => <div>{children}</div>,
  TabsContent: ({ children }: any) => <div>{children}</div>,
  TabsList: ({ children }: any) => <div>{children}</div>,
  TabsTrigger: ({ children }: any) => <button>{children}</button>,
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value }: any) => <div data-testid="progress" data-value={value} />,
}));

vi.mock('@/pages/analytics/SupportCuesTab', () => ({
  SupportCuesTab: () => <div data-testid="support-cues-tab" />,
}));

vi.mock('date-fns', async (importOriginal) => {
  const actual = await importOriginal<typeof import('date-fns')>();
  return { ...actual, format: () => 'Jan 1, 2026' };
});

vi.mock('@mui/material/Box', () => ({
  default: ({ children, component: C = 'div', ...props }: any) => <C {...props}>{children}</C>,
}));

vi.mock('@mui/material/CircularProgress', () => ({ default: () => <div data-testid="circular-progress" /> }));
vi.mock('@mui/icons-material/Warning', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/Person', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/Refresh', () => ({ default: () => <span /> }));

import PredictiveAnalytics from '@/pages/analytics/PredictiveAnalytics';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={makeQC()}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

const RISK_TEXT = /critical|high risk|moderate|low risk|risk distribution|risk level|severity|at[- ]risk|recalculate/i;

const CUE = {
  alertId: 'a1',
  studentId: 's1',
  state: 'SUGGESTED' as const,
  reasonCodes: ['LOW_ATTENDANCE_SIGNAL'],
  limits: 'Based only on recorded attendance; other sources were not used.',
  reviewRequired: true as const,
  createdAt: '2026-01-01T00:00:00.000Z',
};

describe('PredictiveAnalytics', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseRiskAlerts.mockImplementation(() => ({ data: [], isLoading: false, error: null }));
  });

  it('renders the support-cue review header and the cues-are-not-decisions banner', () => {
    render(<PredictiveAnalytics />, { wrapper: Wrapper });
    expect(screen.getByText('Support cues for review')).toBeTruthy();
    expect(screen.getByText(/They are not decisions about a learner/)).toBeTruthy();
  });

  it('FR-007: shows no risk level, severity count or recalculate action', () => {
    mockUseRiskAlerts.mockReturnValue({ data: [CUE], isLoading: false, error: null } as any);
    const { container } = render(<PredictiveAnalytics />, { wrapper: Wrapper });
    expect(container.textContent ?? '').not.toMatch(RISK_TEXT);
    expect(screen.queryByText('Total Students')).toBeNull();
    expect(screen.queryAllByTestId('progress')).toHaveLength(0);
    expect(screen.queryByRole('button', { name: /recalculate/i })).toBeNull();
  });

  it('FR-007: never reads automatic risk scores or prepares a bulk calculation', () => {
    render(<PredictiveAnalytics />, { wrapper: Wrapper });
    expect(mockUseStudentRiskScores).not.toHaveBeenCalled();
    expect(mockBulkCalculate).not.toHaveBeenCalled();
    expect(mockUseRiskAlerts).toHaveBeenCalledWith({ state: ['SUGGESTED', 'UNDER_REVIEW'] }, true);
  });

  it('shows alert cues as suggested and needing review, with reasons and limits', () => {
    mockUseRiskAlerts.mockReturnValue({ data: [CUE], isLoading: false, error: null } as any);
    render(<PredictiveAnalytics />, { wrapper: Wrapper });
    expect(screen.getAllByText('Suggested - needs review').length).toBeGreaterThan(0);
    expect(screen.getAllByText(CUE.limits).length).toBeGreaterThan(0);
  });

  it('renders tabs', () => {
    render(<PredictiveAnalytics />, { wrapper: Wrapper });
    expect(screen.getByText('Overview')).toBeTruthy();
    expect(screen.getByText('Alert cues')).toBeTruthy();
    expect(screen.getByText('Support Cues')).toBeTruthy();
    expect(screen.getByTestId('support-cues-tab')).toBeTruthy();
  });

  it('shows "No active alerts" when alerts array is empty', () => {
    render(<PredictiveAnalytics />, { wrapper: Wrapper });
    expect(screen.getByText('No active alerts')).toBeTruthy();
  });

  it('shows error state when error exists', () => {
    mockUseRiskAlerts.mockReturnValueOnce({
      data: [],
      isLoading: false,
      error: new Error('Failed'),
    } as any);
    render(<PredictiveAnalytics />, { wrapper: Wrapper });
    expect(screen.getByTestId('error-state')).toBeTruthy();
  });
});
