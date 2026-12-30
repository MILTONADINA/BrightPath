import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

type Read = { data: unknown[] | null; isLoading: boolean; error: Error | null; refetch: ReturnType<typeof vi.fn> };
const counsel = vi.hoisted(() => ({
  sessions: { data: null, isLoading: true, error: null, refetch: vi.fn() } as Read,
  welfare: { data: null, isLoading: true, error: null, refetch: vi.fn() } as Read,
}));

vi.mock('@/hooks/useCounseling', () => ({
  useCounselingSessions: () => counsel.sessions,
  useWelfareRecords: () => counsel.welfare,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

import CounselingDashboard from '@/pages/counselor/CounselingDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const loaded = (data: unknown[]): Read => ({ data, isLoading: false, error: null, refetch: vi.fn().mockResolvedValue(undefined) });

describe('CounselingDashboard', () => {
  beforeEach(() => {
    counsel.sessions = { data: null, isLoading: true, error: null, refetch: vi.fn() };
    counsel.welfare = { data: null, isLoading: true, error: null, refetch: vi.fn() };
  });

  it('shows only a progress indicator while either read is loading', () => {
    counsel.welfare = loaded([]);
    const { getByRole, queryByTestId } = wrap(<CounselingDashboard />);
    expect(getByRole('progressbar')).toBeInTheDocument();
    expect(queryByTestId('pageheader')).toBeNull();
  });

  it('shows both empty states when there are no sessions or welfare records', () => {
    counsel.sessions = loaded([]);
    counsel.welfare = loaded([]);
    const { getByText, getByTestId } = wrap(<CounselingDashboard />);
    expect(getByTestId('pageheader')).toHaveAttribute('title', 'Counseling Dashboard');
    expect(getByText('No sessions')).toBeInTheDocument();
    expect(getByText('No welfare records')).toBeInTheDocument();
  });

  it('lists sessions and welfare records with student names', () => {
    counsel.sessions = loaded([
      { id: 's1', student_id: 'st1', date: '2026-02-03', session_date: '2026-02-03', type: 'academic', status: 'scheduled', notes: 'Study plan', student: { first_name: 'Wanjiru', last_name: 'Kamau' } },
    ]);
    counsel.welfare = loaded([
      { id: 'w1', student_id: 'st2', category: 'bullying', severity: 'critical', status: 'scheduled', description: 'x', reported_at: '2026-02-04T09:00:00Z', student: { first_name: 'Juma', last_name: 'Ali' } },
    ]);
    const { getByText } = wrap(<CounselingDashboard />);
    expect(getByText('Wanjiru Kamau')).toBeInTheDocument();
    expect(getByText('Study plan')).toBeInTheDocument();
    expect(getByText('1 sessions')).toBeInTheDocument();
    expect(getByText('Juma Ali')).toBeInTheDocument();
    expect(getByText('bullying')).toBeInTheDocument();
    expect(getByText('critical')).toBeInTheDocument();
    expect(getByText('1 records')).toBeInTheDocument();
  });

  it('shows the error state, not empty tables, when a read fails', () => {
    counsel.sessions = { ...loaded([]), error: new Error('offline') };
    counsel.welfare = loaded([]);
    const { getByTestId, queryByText } = wrap(<CounselingDashboard />);
    expect(getByTestId('errorstate')).toHaveAttribute('title', 'Failed to load');
    expect(queryByText('No sessions')).toBeNull();
  });
});
