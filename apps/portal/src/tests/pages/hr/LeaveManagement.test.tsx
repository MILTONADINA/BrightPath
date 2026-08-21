import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const leaveState = vi.hoisted(() => ({ data: [] as Array<Record<string, unknown>> }));
const useLeaveRequestsMock = vi.hoisted(() => vi.fn(() => ({ data: leaveState.data, isLoading: false, error: null, refetch: vi.fn() })));
vi.mock('@/hooks/useLeave', () => ({ useLeaveRequests: useLeaveRequestsMock }));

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

import LeaveManagement from '@/pages/hr/LeaveManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('LeaveManagement', () => {
  beforeEach(() => { leaveState.data = []; useLeaveRequestsMock.mockClear(); });

  it('renders without crashing', () => {
    const { container } = wrap(<LeaveManagement />);
    expect(container).toBeTruthy();
  });

  it('derives pending and approved views from one successful authoritative query', () => {
    leaveState.data = [
      { id: 'p-tag', leave_type: 'pending-tag', start_date: '2026-08-18', end_date: '2026-08-18', days_requested: 1, status: 'pending' },
      { id: 'a-tag', leave_type: 'approved-tag', start_date: '2026-08-19', end_date: '2026-08-19', days_requested: 1, status: 'approved' },
      { id: 'r-tag', leave_type: 'rejected-tag', start_date: '2026-08-20', end_date: '2026-08-20', days_requested: 1, status: 'rejected' },
    ];
    expect(leaveState.data).toHaveLength(3);
    wrap(<LeaveManagement />);
    expect(useLeaveRequestsMock).toHaveBeenCalledTimes(1);
    const pendingRows = screen.getAllByText('pending-tag');
    const approvedRows = screen.getAllByText('approved-tag');
    expect(pendingRows).toHaveLength(2); // All + Pending tabs.
    expect(approvedRows).toHaveLength(2); // All + Approved tabs.
  });

  it('renders request 21 and later instead of silently slicing the table', () => {
    leaveState.data = Array.from({ length: 25 }, (_, index) => ({
      id: `leave-${index + 1}`, leave_type: `annual-tag-${index + 1}`,
      start_date: '2026-08-18', end_date: '2026-08-18', days_requested: 1, status: 'approved',
    }));
    expect(leaveState.data.length).toBeGreaterThan(20);
    wrap(<LeaveManagement />);
    expect(screen.getAllByText('annual-tag-25').length).toBeGreaterThan(0);
  });
});
