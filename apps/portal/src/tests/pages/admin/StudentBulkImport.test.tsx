import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const studentStats = vi.hoisted(() => ({
  current: { data: { total: 0 }, isLoading: false, error: null as Error | null, refetch: vi.fn() },
}));
vi.mock('@/hooks/queries/useStudentServices', () => ({
  useBulkImportStudents: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useStudentStats: () => studentStats.current,
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Pacific/Kiritimati' }, isLoading: false }),
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => <div data-testid="student-stats-error">{title}<button onClick={retry}>Retry</button></div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

import StudentBulkImport from '@/pages/admin/StudentBulkImport';
import { rowToStudentInput } from '@/pages/admin/student-bulk-import-row';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StudentBulkImport', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    studentStats.current = { data: { total: 0 }, isLoading: false, error: null, refetch: vi.fn() };
  });

  it('passes the caller-resolved tenant day to missing enrollment dates', () => {
    expect(rowToStudentInput({ first_name: 'A', last_name: 'B' }, 0, '2031-07-09'))
      .toEqual(expect.objectContaining({
        enrollment_date: '2031-07-09',
        admission_number: 'IMP-2031-0001',
      }));
  });

  it('shows the stats-backed KPI tiles and upload card once student totals load', () => {
    studentStats.current.data = { total: 42 };
    wrap(<StudentBulkImport />);
    expect(screen.getByTestId('pageheader')).toHaveAttribute('title', 'Student Bulk Import');
    expect(screen.getByText('Total Students')).toBeInTheDocument();
    expect(screen.getAllByText('42')).toHaveLength(2);
    expect(screen.getByText('None')).toBeInTheDocument();
    expect(screen.getByText('Upload Student Data')).toBeInTheDocument();
    expect(screen.queryByTestId('student-stats-error')).toBeNull();
  });

  it('renders and retries a stats rejection before zero student KPIs and import controls', () => {
    studentStats.current.error = new Error('stats outage');
    wrap(<StudentBulkImport />);
    expect(screen.getByTestId('student-stats-error')).toHaveTextContent('Student totals unavailable');
    expect(screen.queryByText('Total Students')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(studentStats.current.refetch).toHaveBeenCalledTimes(1);
  });
});
