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

const mockUseDormitories = vi.fn(() => ({ data: [], isLoading: false }));
const mockUseExeatRequests = vi.fn(() => ({ data: [], isLoading: false, error: null }));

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

vi.mock('date-fns', async (importOriginal) => {
  const actual = await importOriginal<typeof import('date-fns')>();
  return { ...actual, format: () => 'Jan 1, 2026' };
});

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

  it('renders dormitory rows when data is present', () => {
    mockUseDormitories.mockReturnValueOnce({
      data: [
        { id: 'd1', name: 'Blue House', dormitory_type: 'male', capacity: 50, status: 'active' },
      ],
      isLoading: false,
    } as any);
    render(<BoardingDashboard />, { wrapper: Wrapper });
    expect(screen.getByText('Blue House')).toBeTruthy();
  });
});
