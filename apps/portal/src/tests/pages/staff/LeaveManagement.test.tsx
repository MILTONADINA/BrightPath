import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const SELECTED_REQUEST = {
  id: 'lr-1',
  staff_id: 'staff-1',
  leave_type: 'annual',
  start_date: '2024-06-01',
  end_date: '2024-06-05',
  days_count: 5,
  reason: 'Family event',
  status: 'pending',
};

// Controllable so a test can supply the array shape the backend actually
// returns (staff_leave_balances[]), not the keyed object the page consumes.
const balanceMock = vi.hoisted(() => ({ current: null as unknown, error: null as Error | null }));

vi.mock('@/hooks/queries/useStaff', () => ({
  useLeaveRequests: () => ({ data: [SELECTED_REQUEST], error: null, refetch: vi.fn() }),
  useStaffLeaveBalance: () => ({ data: balanceMock.current, error: balanceMock.error, refetch: vi.fn() }),
}));
vi.mock('@/hooks/useTeacherPortal', () => ({ useTeacherStaffId: () => ({ data: 'staff-1', error: null, refetch: vi.fn() }) }));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="read-error">read-error</div> }));

// Expose onSelect so the regression test can trigger the previously-crashing path.
vi.mock('@/pages/staff/LeaveManagementComponents', () => ({
  LeaveRequestsList: ({ onSelect }: { onSelect?: (r: typeof SELECTED_REQUEST) => void }) => (
    <button data-testid="select-request" onClick={() => onSelect?.(SELECTED_REQUEST)}>
      select
    </button>
  ),
  CreateLeaveRequestDialog: () => <div data-testid="create-leave-dialog" />,
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

import { StaffLeaveManagementPage } from '@/pages/staff/LeaveManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StaffLeaveManagementPage', () => {
  it('INV-TRUTH-001: distinguishes a leave balance outage from zero balances', () => { balanceMock.error = new Error('offline'); const { getByTestId, queryByText } = wrap(<StaffLeaveManagementPage />); expect(getByTestId('read-error')).toBeTruthy(); expect(queryByText('Annual Leave')).toBeNull(); balanceMock.error = null; });
  it('renders StaffLeaveManagementPage without crashing', () => {
    const { container } = wrap(<StaffLeaveManagementPage />);
    expect(container).toBeTruthy();
  });

  // Regression for the LeaveManagement sibling of the round-8 useState bug:
  // `setSelectedRequest` was mis-destructured as the state VALUE, so selecting a
  // request threw "setSelectedRequest is not a function". Selecting must now
  // surface the read-only request-details panel.
  it('shows the selected request details panel on select without crashing', () => {
    const { getAllByTestId, queryByText, getByText } = wrap(
      <StaffLeaveManagementPage />,
    );

    expect(queryByText(/Request Details/)).toBeNull();

    // The page renders LeaveRequestsList once per tab (My / Pending / All) and
    // the mocked Tabs render every TabsContent, so there are three select
    // buttons — click the first. Pre-fix this threw "setSelectedRequest is not
    // a function"; it must now open the read-only details panel.
    expect(() =>
      fireEvent.click(getAllByTestId('select-request')[0]),
    ).not.toThrow();

    expect(getByText(/Request Details/)).toBeTruthy();
    expect(getByText(/Family event/)).toBeTruthy();
  });

  // Regression: the balance cards always rendered 0 because the page read a
  // keyed object (leaveBalance.annual?.remaining) while the backend returns
  // staff_leave_balances[] with remaining_days/used_days. The page must now
  // reshape the array and show real remaining/taken values.
  it('renders real leave-balance values from the array API shape', () => {
    balanceMock.current = [
      { leave_type: 'annual', remaining_days: '15.00', used_days: '6.00', total_days: '21.00' },
      { leave_type: 'sick', remaining_days: '12.00', used_days: '2.00', total_days: '14.00' },
    ];
    try {
      const { getByText, container } = wrap(<StaffLeaveManagementPage />);
      expect(getByText('15.00')).toBeTruthy(); // annual remaining
      expect(getByText('12.00')).toBeTruthy(); // sick remaining
      // the entitlement is the balance row's own total, not a constant
      expect(container.textContent).toContain('6.00 taken of 21.00 days');
      expect(container.textContent).toContain('2.00 taken of 14.00 days');
      expect(container.textContent).toContain('No balance on record');
    } finally {
      balanceMock.current = null;
    }
  });

  it('shows the employer policy total, not a hardcoded 21, when the policy grants a different entitlement', () => {
    balanceMock.current = [
      { leave_type: 'annual', remaining_days: '27.00', used_days: '3.00', total_days: '30.00' },
    ];
    try {
      const { container } = wrap(<StaffLeaveManagementPage />);
      expect(container.textContent).toContain('3.00 taken of 30.00 days');
      expect(container.textContent).not.toContain('of 21');
    } finally {
      balanceMock.current = null;
    }
  });

  it('reads a partially approved request as words in the details panel, not snake_case', () => {
    SELECTED_REQUEST.status = 'partially_approved';
    try {
      const { getAllByTestId, container } = wrap(<StaffLeaveManagementPage />);
      fireEvent.click(getAllByTestId('select-request')[0]);
      expect(container.textContent).toContain('Status: partially approved');
      expect(container.textContent).not.toContain('partially_approved');
    } finally {
      SELECTED_REQUEST.status = 'pending';
    }
  });
});
