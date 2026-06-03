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
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@/lib/production-logger', () => ({ default: { log: vi.fn(), error: vi.fn(), warn: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('date-fns', async (importOriginal) => {
  const actual = await importOriginal<typeof import('date-fns')>();
  return { ...actual, format: () => 'Jan 01, 2026' };
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick }: any) => <button onClick={onClick}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children }: any) => <span data-testid="badge">{children}</span>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input {...props} />,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children }: any) => <div>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableCell: ({ children }: any) => <td>{children}</td>,
  TableHead: ({ children }: any) => <th>{children}</th>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
}));

vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children }: any) => <div>{children}</div>,
  DropdownMenuContent: ({ children }: any) => <div>{children}</div>,
  DropdownMenuItem: ({ children, onClick }: any) => <div onClick={onClick}>{children}</div>,
  DropdownMenuLabel: ({ children }: any) => <div>{children}</div>,
  DropdownMenuSeparator: () => <hr />,
  DropdownMenuTrigger: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <div data-testid="loading-spinner" />,
}));

vi.mock('@mui/material/Box', () => ({ default: ({ children, component: C = 'div', ...props }: any) => <C {...props}>{children}</C> }));
vi.mock('@mui/icons-material/Add', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/Edit', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/MoreVert', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/Search', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/VisibilityOutlined', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/Warning', () => ({ default: () => <span /> }));

vi.mock('@/pages/admin/disciplinary/disciplinaryConstants', () => ({
  SEVERITY_LEVELS: [
    { value: 'minor', label: 'Minor', color: 'bg-yellow-500' },
    { value: 'major', label: 'Major', color: 'bg-red-500' },
  ],
  INCIDENT_STATUSES: [
    { value: 'reported', label: 'Reported' },
    { value: 'resolved', label: 'Resolved' },
  ],
}));

import { IncidentTable } from '@/pages/admin/disciplinary/IncidentTable';
import type { Incident } from '@/pages/admin/disciplinary/disciplinaryConstants';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const baseProps = {
  incidents: [] as Incident[],
  isLoading: false,
  searchQuery: '',
  onSearchChange: vi.fn(),
  severityFilter: '',
  onSeverityFilterChange: vi.fn(),
  statusFilter: '',
  onStatusFilterChange: vi.fn(),
  onCreateClick: vi.fn(),
  onEditClick: vi.fn(),
  onViewClick: vi.fn(),
};

function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={makeQC()}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('IncidentTable', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders without crashing', () => {
    render(<IncidentTable {...baseProps} />, { wrapper: Wrapper });
    expect(screen.getByText('Behavior Incidents')).toBeTruthy();
  });

  it('shows loading spinner when isLoading is true', () => {
    render(<IncidentTable {...baseProps} isLoading={true} />, { wrapper: Wrapper });
    expect(screen.getByTestId('loading-spinner')).toBeTruthy();
  });

  it('shows empty state when no incidents', () => {
    render(<IncidentTable {...baseProps} />, { wrapper: Wrapper });
    expect(screen.getByText('No incidents found')).toBeTruthy();
  });

  it('shows "Report First Incident" button when no filters active and no incidents', () => {
    render(<IncidentTable {...baseProps} />, { wrapper: Wrapper });
    expect(screen.getByText('Report First Incident')).toBeTruthy();
  });

  it('shows filter hint when filters are active but no incidents', () => {
    render(<IncidentTable {...baseProps} searchQuery="test" />, { wrapper: Wrapper });
    expect(screen.getByText('Try adjusting your filters')).toBeTruthy();
  });

  it('renders incident rows when incidents are provided', () => {
    const incidents: Incident[] = [
      {
        id: 'i1',
        incident_date: '2026-01-15',
        category: 'Bullying',
        severity: 'minor',
        status: 'reported',
        students: { first_name: 'Alice', last_name: 'Smith' },
      } as unknown as Incident,
    ];
    render(<IncidentTable {...baseProps} incidents={incidents} />, { wrapper: Wrapper });
    expect(screen.getByText('Alice Smith')).toBeTruthy();
    expect(screen.getByText('Bullying')).toBeTruthy();
  });

  it('calls onCreateClick when Report First Incident clicked', () => {
    const onCreateClick = vi.fn();
    render(<IncidentTable {...baseProps} onCreateClick={onCreateClick} />, { wrapper: Wrapper });
    screen.getByText('Report First Incident').click();
    expect(onCreateClick).toHaveBeenCalledOnce();
  });
});
