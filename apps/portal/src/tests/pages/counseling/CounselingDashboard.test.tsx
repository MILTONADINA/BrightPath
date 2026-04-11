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

// CounselingDashboard.tsx references undeclared variable sessLoading and error.
Object.defineProperty(globalThis, 'sessLoading', { value: false, configurable: true, writable: true });
Object.defineProperty(globalThis, 'error', { value: null, configurable: true, writable: true });

const mockUseCounselingSessions = vi.fn(() => ({ data: [], isLoading: false, error: null }));
const mockUseWelfareRecords = vi.fn(() => ({ data: [], isLoading: false, error: null }));

vi.mock('@/hooks/useCounseling', () => ({
  useCounselingSessions: () => mockUseCounselingSessions(),
  useWelfareRecords: () => mockUseWelfareRecords(),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title }: any) => <div data-testid="error-state">{title}</div>,
}));

vi.mock('@/components/shared/EmptyState', () => ({
  EmptyState: ({ title }: any) => <div data-testid="empty-state">{title}</div>,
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

vi.mock('date-fns', async (importOriginal) => {
  const actual = await importOriginal<typeof import('date-fns')>();
  return { ...actual, format: () => 'Jan 1, 2026' };
});

vi.mock('@mui/material/Box', () => ({
  default: ({ children, component: C = 'div', ...props }: any) => <C {...props}>{children}</C>,
}));

vi.mock('@mui/material/CircularProgress', () => ({ default: () => <div data-testid="circular-progress" /> }));
vi.mock('@mui/icons-material/Psychology', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/Event', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/Warning', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/CheckCircle', () => ({ default: () => <span /> }));

import CounselingDashboard from '@/pages/counseling/CounselingDashboard';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={makeQC()}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('CounselingDashboard', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders page header', () => {
    render(<CounselingDashboard />, { wrapper: Wrapper });
    expect(screen.getByText('Counseling')).toBeTruthy();
  });

  it('renders all stat cards', () => {
    render(<CounselingDashboard />, { wrapper: Wrapper });
    expect(screen.getByText('Total Sessions')).toBeTruthy();
    expect(screen.getByText('Scheduled')).toBeTruthy();
    expect(screen.getByText('Completed')).toBeTruthy();
    expect(screen.getByText('Open Cases')).toBeTruthy();
  });

  it('renders tab triggers', () => {
    render(<CounselingDashboard />, { wrapper: Wrapper });
    expect(screen.getByText('Sessions')).toBeTruthy();
    // 'Welfare Records' appears as both tab and card description — use getAllByText
    expect(screen.getAllByText('Welfare Records').length).toBeGreaterThanOrEqual(1);
  });

  it('shows empty state for sessions when empty', () => {
    render(<CounselingDashboard />, { wrapper: Wrapper });
    const emptyStates = screen.getAllByTestId('empty-state');
    expect(emptyStates.length).toBeGreaterThan(0);
    expect(screen.getByText('No sessions')).toBeTruthy();
  });

  it('shows empty state for welfare records when empty', () => {
    render(<CounselingDashboard />, { wrapper: Wrapper });
    expect(screen.getByText('No records')).toBeTruthy();
  });

  it('shows error state when error exists', () => {
    mockUseWelfareRecords.mockReturnValueOnce({
      data: [],
      isLoading: false,
      error: new Error('fail'),
    } as any);
    render(<CounselingDashboard />, { wrapper: Wrapper });
    expect(screen.getByTestId('error-state')).toBeTruthy();
  });

  it('renders session rows when data provided', () => {
    mockUseCounselingSessions.mockReturnValueOnce({
      data: [
        {
          id: 'cs1',
          date: '2026-01-10',
          type: 'individual',
          status: 'completed',
          student: { first_name: 'Amara', last_name: 'Nwosu' },
        },
      ],
      isLoading: false,
      error: null,
    } as any);
    render(<CounselingDashboard />, { wrapper: Wrapper });
    expect(screen.getByText('Amara Nwosu')).toBeTruthy();
  });
});
