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

vi.mock('@/hooks/useRiskAnalytics', () => ({
  useRiskAnalytics: () => ({
    stats: { unacknowledgedAlerts: 0 },
    statsLoading: false,
    scoresLoading: false,
    alertsLoading: false,
    riskScores: [],
    alerts: [],
    selectedRiskLevel: 'all',
    setSelectedRiskLevel: vi.fn(),
    bulkCalculate: { mutate: vi.fn(), isPending: false },
    acknowledgeAlert: { mutate: vi.fn(), isPending: false },
    resolveAlert: { mutate: vi.fn(), isPending: false },
    dismissAlert: { mutate: vi.fn(), isPending: false },
    resolveDialogOpen: false,
    setResolveDialogOpen: vi.fn(),
    selectedAlert: null,
    setSelectedAlert: vi.fn(),
    resolutionNotes: '',
    setResolutionNotes: vi.fn(),
    handleResolve: vi.fn(),
  }),
}));

vi.mock('@/components/layout/PageHeader', () => ({
  PageHeader: ({ title, actions }: any) => (
    <div data-testid="page-header">{title}{actions}</div>
  ),
}));

vi.mock('@/components/analytics/RiskIndicatorCards', () => ({
  RiskIndicatorCards: () => <div data-testid="risk-indicator-cards" />,
}));

vi.mock('@/pages/analytics/StudentRiskCard', () => ({
  StudentRiskCard: ({ score }: any) => <div data-testid="student-risk-card">{score.id}</div>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children }: any) => <span data-testid="badge">{children}</span>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: any) => (
    <button onClick={onClick} disabled={disabled}>{children}</button>
  ),
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children }: any) => <div>{children}</div>,
  TabsContent: ({ children }: any) => <div>{children}</div>,
  TabsList: ({ children }: any) => <div>{children}</div>,
  TabsTrigger: ({ children }: any) => <button>{children}</button>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children }: any) => <div>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value }: any) => <div data-testid="progress" data-value={value} />,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: any) => <div data-testid="alert">{children}</div>,
  AlertDescription: ({ children }: any) => <div>{children}</div>,
  AlertTitle: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: any) => <div>{children}</div>,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
  DialogTrigger: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: any) => <textarea {...props} />,
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: () => <div data-testid="skeleton" />,
}));

vi.mock('date-fns', async (importOriginal) => {
  const actual = await importOriginal<typeof import('date-fns')>();
  return { ...actual, formatDistanceToNow: () => '2 hours ago' };
});

vi.mock('@mui/material/Box', () => ({
  default: ({ children, component: C = 'div', ...props }: any) => <C {...props}>{children}</C>,
}));

vi.mock('@mui/icons-material/Assignment', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/CalendarToday', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/Cancel', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/CheckCircle', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/Refresh', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/School', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/Visibility', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/Warning', () => ({ default: () => <span /> }));

import RiskDashboard from '@/pages/analytics/RiskDashboard';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={makeQC()}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('RiskDashboard', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders without crashing', () => {
    render(<RiskDashboard />, { wrapper: Wrapper });
    expect(screen.getByText('Risk Analytics Dashboard')).toBeTruthy();
  });

  it('renders risk indicator cards', () => {
    render(<RiskDashboard />, { wrapper: Wrapper });
    expect(screen.getByTestId('risk-indicator-cards')).toBeTruthy();
  });

  it('renders tabs', () => {
    render(<RiskDashboard />, { wrapper: Wrapper });
    expect(screen.getByText('At-Risk Students')).toBeTruthy();
    expect(screen.getByText('Alerts')).toBeTruthy();
  });

  it('shows no at-risk students alert when empty', () => {
    render(<RiskDashboard />, { wrapper: Wrapper });
    expect(screen.getByText('No At-Risk Students')).toBeTruthy();
  });

  it('shows no alerts message when empty', () => {
    render(<RiskDashboard />, { wrapper: Wrapper });
    expect(screen.getByText('No Active Alerts')).toBeTruthy();
  });

  it('renders recalculate button', () => {
    render(<RiskDashboard />, { wrapper: Wrapper });
    // Button text may be split by icon span — use a regex matcher
    expect(screen.getByText(/Recalculate All/)).toBeTruthy();
  });

  it('renders risk level legend', () => {
    render(<RiskDashboard />, { wrapper: Wrapper });
    expect(screen.getByText('Risk Level Guide')).toBeTruthy();
    expect(screen.getByText(/Critical \(75-100\)/)).toBeTruthy();
  });
});
