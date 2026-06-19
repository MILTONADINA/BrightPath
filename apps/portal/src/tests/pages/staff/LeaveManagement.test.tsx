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

vi.mock('@/hooks/queries/useStaff', () => ({
  useLeaveRequests: () => ({ data: [SELECTED_REQUEST] }),
  useStaffLeaveBalance: () => ({ data: null }),
}));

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

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));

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
});
