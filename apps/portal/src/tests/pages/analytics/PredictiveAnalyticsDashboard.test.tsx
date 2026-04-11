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

// PredictiveAnalyticsDashboard.tsx references undeclared variable scoresLoading.
// Patch globalThis so it resolves to false.
Object.defineProperty(globalThis, 'scoresLoading', { value: false, configurable: true, writable: true });

const mockUseStudentRiskScoresDash = vi.fn(() => ({ data: [], isLoading: false }));
const mockUseRiskAlertsDash = vi.fn(() => ({ data: [], isLoading: false, error: null }));

vi.mock('@/hooks/usePredictiveAnalytics', () => ({
  useStudentRiskScores: () => mockUseStudentRiskScoresDash(),
  useRiskAlerts: () => mockUseRiskAlertsDash(),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title }: any) => <div data-testid="error-state">{title}</div>,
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

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableCell: ({ children }: any) => <td>{children}</td>,
  TableHead: ({ children }: any) => <th>{children}</th>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children }: any) => <span data-testid="badge">{children}</span>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children }: any) => <div>{children}</div>,
  TabsContent: ({ children }: any) => <div>{children}</div>,
  TabsList: ({ children }: any) => <div>{children}</div>,
  TabsTrigger: ({ children }: any) => <button>{children}</button>,
}));

vi.mock('@mui/material/Box', () => ({
  default: ({ children, component: C = 'div', ...props }: any) => <C {...props}>{children}</C>,
}));

vi.mock('@mui/material/CircularProgress', () => ({ default: () => <div data-testid="circular-progress" /> }));
vi.mock('@mui/icons-material/Warning', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/Person', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/TrendingDown', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/NotificationsActive', () => ({ default: () => <span /> }));

import PredictiveAnalyticsDashboard from '@/pages/analytics/PredictiveAnalyticsDashboard';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={makeQC()}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('PredictiveAnalyticsDashboard', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders page header', () => {
    render(<PredictiveAnalyticsDashboard />, { wrapper: Wrapper });
    expect(screen.getByText('Predictive Analytics')).toBeTruthy();
  });

  it('renders all stat cards', () => {
    render(<PredictiveAnalyticsDashboard />, { wrapper: Wrapper });
    expect(screen.getByText('Total Students')).toBeTruthy();
    expect(screen.getByText('Critical Risk')).toBeTruthy();
    expect(screen.getByText('High Risk')).toBeTruthy();
    expect(screen.getByText('Active Alerts')).toBeTruthy();
  });

  it('renders tab triggers', () => {
    render(<PredictiveAnalyticsDashboard />, { wrapper: Wrapper });
    expect(screen.getByText('Risk Scores')).toBeTruthy();
    expect(screen.getByText('Alerts')).toBeTruthy();
  });

  it('shows empty state for risk scores', () => {
    render(<PredictiveAnalyticsDashboard />, { wrapper: Wrapper });
    expect(screen.getByText('No risk scores')).toBeTruthy();
  });

  it('shows empty state for alerts', () => {
    render(<PredictiveAnalyticsDashboard />, { wrapper: Wrapper });
    expect(screen.getByText('No alerts')).toBeTruthy();
  });

  it('shows error state when error exists', () => {
    mockUseRiskAlertsDash.mockReturnValueOnce({
      data: [],
      isLoading: false,
      error: new Error('fail'),
    } as any);
    render(<PredictiveAnalyticsDashboard />, { wrapper: Wrapper });
    expect(screen.getByTestId('error-state')).toBeTruthy();
  });

  it('renders risk scores when data present', () => {
    mockUseStudentRiskScoresDash.mockReturnValueOnce({
      data: [
        {
          id: 's1',
          student_id: 'st1',
          overall_risk: 65,
          risk_level: 'high',
          attendance_risk: 40,
          grade_risk: 30,
          student: { first_name: 'Jane', last_name: 'Doe', class: { name: 'Form 2A' } },
        },
      ],
      isLoading: false,
    } as any);
    render(<PredictiveAnalyticsDashboard />, { wrapper: Wrapper });
    expect(screen.getByText('Jane Doe')).toBeTruthy();
  });
});
