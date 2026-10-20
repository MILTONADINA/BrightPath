import { describe, it, expect, vi } from 'vitest';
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

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <div data-testid="textarea" {...props}>{children}</div>
}));

vi.mock('@/pages/hr/leaveRequestTypes', () => ({
  statusColors: (props: any) => <div data-testid="statusColors">{props.children || 'statusColors'}</div>
}));

const requestsMock = vi.hoisted(() => ({
  rows: [] as Array<Record<string, unknown>>,
}));
vi.mock('@/hooks/queries/useStaff', () => ({
  useLeaveRequests: () => ({ data: requestsMock.rows, isLoading: false, error: null }),
  useApproveLeaveRequest: () => ({ mutate: vi.fn() }),
  useRejectLeaveRequest: () => ({ mutate: vi.fn() }),
}));

import StaffLeaveRequests from '@/pages/hr/StaffLeaveRequests';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StaffLeaveRequests', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<StaffLeaveRequests />);
    expect(container).toBeTruthy();
  });

  it('reads a partially approved status as words, not snake_case', () => {
    requestsMock.rows = [{
      id: 'lr-p', staff_id: 's1', leave_type: 'annual', start_date: '2026-06-01', end_date: '2026-06-03',
      days_count: 3, created_at: '2026-05-01T00:00:00Z', reason_category: 'family', status: 'partially_approved',
      staff: { id: 's1', staff_number: 'EMP-1', profiles: { full_name: 'Jane Smith' } },
    }];
    try {
      const { container } = wrap(<StaffLeaveRequests />);
      expect(container.textContent).toContain('partially approved');
      expect(container.textContent).not.toContain('partially_approved');
    } finally {
      requestsMock.rows = [];
    }
  });
});
