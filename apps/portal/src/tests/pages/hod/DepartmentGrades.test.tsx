import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'hod' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }));

const api = vi.hoisted(() => ({
  fetchDepartmentPendingGrades: vi.fn().mockResolvedValue([]),
  fetchHodCapabilities: vi.fn().mockResolvedValue({ verifyGrades: true, departmentIds: ['dept1'] }),
  verifyGrades: vi.fn().mockResolvedValue(0),
}));

vi.mock('@/lib/api/hod', () => api);

vi.mock('@/hooks/useHODDepartment', () => ({
  useHODDepartment: () => ({
    data: { id: 'dept1', name: 'Mathematics Department' },
    isLoading: false,
  }),
}));

vi.mock('@/pages/hod/DepartmentGradesSummaryCards', () => ({
  DepartmentGradesSummaryCards: (props: any) => <div data-testid="DepartmentGradesSummaryCards">{props.pendingCount}</div>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: (props: any) => <input type="checkbox" data-testid="checkbox" {...props} />,
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: (props: any) => <div data-testid="skeleton" {...props} />,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>,
}));

import DepartmentGrades from '@/pages/hod/DepartmentGrades';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('DepartmentGrades', () => {
  it('reads the pending-grade queue for the HOD\'s own department when the grant covers it', async () => {
    api.fetchDepartmentPendingGrades.mockClear();
    const fresh = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={fresh}><MemoryRouter><DepartmentGrades /></MemoryRouter></QueryClientProvider>);
    expect(await screen.findByText(/No grades pending verification/)).toBeTruthy();
    expect(api.fetchDepartmentPendingGrades).toHaveBeenCalledWith('dept1');
    expect(screen.queryByText(/do not hold grade approval/)).toBeNull();
  });

  it('renders summary cards', async () => {
    wrap(<DepartmentGrades />);
    expect(await screen.findByTestId('DepartmentGradesSummaryCards')).toBeTruthy();
  });

  it('renders Verify Selected button', async () => {
    wrap(<DepartmentGrades />);
    expect(await screen.findByText(/Verify Selected/)).toBeTruthy();
  });

  it('renders all-up-to-date alert when no pending grades', async () => {
    wrap(<DepartmentGrades />);
    expect(await screen.findByText(/No grades pending verification/)).toBeTruthy();
  });
});

// Feature 13 FR-002: the Verify action follows GET /hod/capabilities (the
// BP-GRADE-APPROVE-001 grant in this department's school), never headship.
describe('DepartmentGrades verify action follows the capability read', () => {
  it.each([
    ['headship without the grant', { verifyGrades: false, departmentIds: [] }],
    ['a grant for another department only', { verifyGrades: true, departmentIds: ['dept-other'] }],
  ])('%s: no Verify action and no pending-queue read', async (_name, caps) => {
    api.fetchHodCapabilities.mockResolvedValueOnce(caps);
    api.fetchDepartmentPendingGrades.mockClear();
    const fresh = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={fresh}><MemoryRouter><DepartmentGrades /></MemoryRouter></QueryClientProvider>);
    expect(await screen.findByText(/do not hold grade approval/)).toBeTruthy();
    expect(screen.queryByText(/Verify Selected/)).toBeNull();
    expect(screen.queryByTestId('DepartmentGradesSummaryCards')).toBeNull();
    expect(api.fetchDepartmentPendingGrades).not.toHaveBeenCalled();
  });
});
