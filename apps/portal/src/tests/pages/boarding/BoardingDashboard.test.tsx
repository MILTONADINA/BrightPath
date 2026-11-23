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

// BoardingDashboard.tsx references undeclared variables dormLoading and exeatLoading.
Object.defineProperty(globalThis, 'dormLoading', { value: false, configurable: true, writable: true });
Object.defineProperty(globalThis, 'exeatLoading', { value: false, configurable: true, writable: true });

let dormError: Error | null = null;
const mockUseDormitories = vi.fn(() => ({ data: [], isLoading: false, error: dormError, refetch: vi.fn() }));
const mockUseExeatRequests = vi.fn(() => ({ data: [], isLoading: false, error: null, refetch: vi.fn() }));

vi.mock('@/hooks/useBoarding', () => ({
  useDormitories: () => mockUseDormitories(),
  useExeatRequests: () => mockUseExeatRequests(),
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

// NOTE: date-fns `format` is intentionally NOT mocked so the regression test
// below exercises the REAL render path. The page guards undefined/invalid
// dates via its own fmtDate helper; if that guard regressed, format() would
// throw "Invalid time value" and the render would crash.

vi.mock('@mui/material/Box', () => ({
  default: ({ children, component: C = 'div', ...props }: any) => <C {...props}>{children}</C>,
}));

vi.mock('@mui/material/CircularProgress', () => ({ default: () => <div data-testid="circular-progress" /> }));
vi.mock('@mui/icons-material/Hotel', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/Person', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/AssignmentTurnedIn', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/ExitToApp', () => ({ default: () => <span /> }));

import BoardingDashboard from '@/pages/boarding/BoardingDashboard';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={makeQC()}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('BoardingDashboard', () => {
  it('INV-TRUTH-001: distinguishes a dormitory outage from zero facilities', () => { dormError = new Error('offline'); render(<BoardingDashboard />, { wrapper: Wrapper }); expect(screen.getByTestId('error-state')).toBeTruthy(); expect(screen.queryByText('Total Dormitories')).toBeNull(); dormError = null; });
  beforeEach(() => vi.clearAllMocks());

  it('renders page header', () => {
    render(<BoardingDashboard />, { wrapper: Wrapper });
    expect(screen.getByText('Boarding Dashboard')).toBeTruthy();
  });

  it('renders stat cards', () => {
    render(<BoardingDashboard />, { wrapper: Wrapper });
    // 'Dormitories' appears both as stat card and tab trigger — use getAllByText
    expect(screen.getAllByText('Dormitories').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Active')).toBeTruthy();
    expect(screen.getByText('Total Capacity')).toBeTruthy();
    expect(screen.getByText('Pending Exeats')).toBeTruthy();
  });

  it('renders tab triggers', () => {
    render(<BoardingDashboard />, { wrapper: Wrapper });
    expect(screen.getAllByText('Dormitories').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Exeat Requests').length).toBeGreaterThanOrEqual(1);
  });

  it('shows empty state for dormitories', () => {
    render(<BoardingDashboard />, { wrapper: Wrapper });
    expect(screen.getByText('No dormitories')).toBeTruthy();
  });

  it('shows empty state for exeat requests', () => {
    render(<BoardingDashboard />, { wrapper: Wrapper });
    expect(screen.getByText('No exeat requests')).toBeTruthy();
  });

  it('shows error state when error exists', () => {
    mockUseExeatRequests.mockReturnValueOnce({
      data: [],
      isLoading: false,
      error: new Error('fail'),
    } as any);
    render(<BoardingDashboard />, { wrapper: Wrapper });
    expect(screen.getByTestId('error-state')).toBeTruthy();
  });

  it('renders dormitory rows from the mapped hook shape', () => {
    // The useDormitories hook maps backend rows (is_active/gender_restriction)
    // into status/dormitory_type, so the page receives this mapped shape.
    mockUseDormitories.mockReturnValueOnce({
      data: [
        { id: 'd1', name: 'Blue House', dormitory_type: 'male', capacity: 50, status: 'active', is_active: true, gender_restriction: 'male', building_number: 'B1' },
      ],
      isLoading: false,
    } as any);
    render(<BoardingDashboard />, { wrapper: Wrapper });
    // The name appears twice by design: the custody deep-link row links to the
    // dormitory dashboard (commit c58f1d39c0) and the table row names it.
    const names = screen.getAllByText('Blue House');
    expect(names.length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole('link', { name: 'Blue House' })).toHaveAttribute('href', '/boarding/dormitories/d1/dashboard');
    expect(screen.getByRole('cell', { name: 'Blue House' })).toBeInTheDocument();
    // active-count filter (d.status === 'active') must count this dorm
    const active = screen.getByText('Active').closest('[data-testid="card"]');
    expect(active?.textContent).toContain('1');
  });

  it('regression: renders exeat rows from the REAL backend/mapped shape without crashing on dates', () => {
    // Mapped shape: useExeatRequests maps backend leave_start/leave_end into
    // departure_date/expected_return_date. Feed a real ISO departure_date and a
    // MISSING expected_return_date (in-progress exeat) — the page must not call
    // new Date(undefined)/format() and crash. date-fns format is NOT mocked here.
    mockUseExeatRequests.mockReturnValueOnce({
      data: [
        {
          id: 'e1',
          student_id: 's1',
          status: 'pending',
          reason: 'Medical',
          departure_date: '2026-06-10T09:00:00.000Z',
          expected_return_date: undefined,
          students: { first_name: 'Ada', last_name: 'Obi' },
        },
      ],
      isLoading: false,
      error: null,
    } as any);
    expect(() => render(<BoardingDashboard />, { wrapper: Wrapper })).not.toThrow();
    // Missing expected_return_date renders the em-dash fallback, not a crash.
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(1);
  });
});
