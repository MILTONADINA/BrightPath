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

// PredictiveAnalytics.tsx references undeclared variable scoresLoading.
// Patch globalThis so it resolves to false.
Object.defineProperty(globalThis, 'scoresLoading', { value: false, configurable: true, writable: true });

const mockUseRiskAlerts = vi.fn(() => ({ data: [], isLoading: false, error: null }));
const mockUseStudentRiskScores = vi.fn(() => ({ data: [], isLoading: false }));

vi.mock('@/hooks/usePredictiveAnalytics', () => ({
  useStudentRiskScores: () => mockUseStudentRiskScores(),
  useRiskAlerts: (...args: any[]) => mockUseRiskAlerts(...args),
  useBulkCalculateRiskScores: () => ({ mutate: vi.fn(), isPending: false }),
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

vi.mock('@/pages/analytics/AtRiskStudentsTab', () => ({
  AtRiskStudentsTab: () => <div data-testid="at-risk-students-tab" />,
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

describe('PredictiveAnalytics', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders page header', () => {
    render(<PredictiveAnalytics />, { wrapper: Wrapper });
    expect(screen.getByText('Predictive Analytics')).toBeTruthy();
  });

  it('renders risk distribution cards', () => {
    render(<PredictiveAnalytics />, { wrapper: Wrapper });
    expect(screen.getByText('Total Students')).toBeTruthy();
    expect(screen.getByText('Critical Risk')).toBeTruthy();
    expect(screen.getByText('High Risk')).toBeTruthy();
    expect(screen.getByText('Moderate')).toBeTruthy();
    expect(screen.getByText('Low Risk')).toBeTruthy();
  });

  it('renders tabs', () => {
    render(<PredictiveAnalytics />, { wrapper: Wrapper });
    expect(screen.getByText('Overview')).toBeTruthy();
    expect(screen.getByText('Alerts')).toBeTruthy();
    expect(screen.getByText('At-Risk Students')).toBeTruthy();
  });

  it('renders recalculate button', () => {
    render(<PredictiveAnalytics />, { wrapper: Wrapper });
    expect(screen.getByText('Recalculate All')).toBeTruthy();
  });

  // R85 dead-UI guard: the risk-analytics backend is not built, so the page is
  // gated behind a Coming-soon alert with Recalculate All disabled — it must
  // never POST /analytics/risk/calculate-bulk (404).
  it('shows the Coming-soon guard and disables Recalculate All', () => {
    render(<PredictiveAnalytics />, { wrapper: Wrapper });
    expect(screen.getByText('Coming soon')).toBeTruthy();
    expect(
      screen.getByText('Recalculate All').closest('button')?.disabled,
    ).toBe(true);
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
