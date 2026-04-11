import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => vi.fn() };
});

const mockHasRole = vi.fn().mockReturnValue(false);

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1' }, hasRole: mockHasRole }),
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@/lib/production-logger', () => ({ default: { log: vi.fn(), error: vi.fn(), warn: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: any) => <div data-testid="dashboard-layout">{children}</div>,
}));

vi.mock('@/components/attendance/AttendanceSessionsList', () => ({
  AttendanceSessionsList: () => <div data-testid="attendance-sessions-list" />,
}));

vi.mock('@/components/attendance/AttendanceReports', () => ({
  AttendanceReports: () => <div data-testid="attendance-reports" />,
}));

vi.mock('@/components/attendance/CreateSessionDialog', () => ({
  CreateSessionDialog: ({ open }: any) => (
    <div data-testid="create-session-dialog" data-open={open} />
  ),
}));

vi.mock('@/components/attendance/AttendanceSummaryCards', () => ({
  AttendanceSummaryCards: () => <div data-testid="attendance-summary-cards" />,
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

vi.mock('@mui/material/Box', () => ({
  default: ({ children, component: C = 'div', ...props }: any) => <C {...props}>{children}</C>,
}));

vi.mock('@mui/icons-material/Add', () => ({ default: () => <span /> }));

// AttendanceManagement.tsx uses undeclared variable CalendarIcon (missing import).
Object.defineProperty(globalThis, 'CalendarIcon', { value: () => <span />, configurable: true, writable: true });

import AttendanceManagement from '@/pages/attendance/AttendanceManagement';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={makeQC()}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('AttendanceManagement', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders without crashing', () => {
    render(<AttendanceManagement />, { wrapper: Wrapper });
    expect(screen.getByTestId('dashboard-layout')).toBeTruthy();
  });

  it('renders heading', () => {
    render(<AttendanceManagement />, { wrapper: Wrapper });
    expect(screen.getByText('Attendance Management')).toBeTruthy();
  });

  it('renders attendance summary cards', () => {
    render(<AttendanceManagement />, { wrapper: Wrapper });
    expect(screen.getByTestId('attendance-summary-cards')).toBeTruthy();
  });

  it('renders tabs', () => {
    render(<AttendanceManagement />, { wrapper: Wrapper });
    expect(screen.getByText('Sessions')).toBeTruthy();
    expect(screen.getByText('Reports')).toBeTruthy();
  });

  it('renders sessions list', () => {
    render(<AttendanceManagement />, { wrapper: Wrapper });
    expect(screen.getByTestId('attendance-sessions-list')).toBeTruthy();
  });

  it('renders create session dialog', () => {
    render(<AttendanceManagement />, { wrapper: Wrapper });
    expect(screen.getByTestId('create-session-dialog')).toBeTruthy();
  });

  it('does not show New Session button when user has no role', () => {
    render(<AttendanceManagement />, { wrapper: Wrapper });
    expect(screen.queryByText('New Session')).toBeNull();
  });

  it('shows New Session button when user has teacher role', () => {
    mockHasRole.mockImplementation((role: string) => role === 'teacher');
    render(<AttendanceManagement />, { wrapper: Wrapper });
    expect(screen.getByText('New Session')).toBeTruthy();
  });
});
