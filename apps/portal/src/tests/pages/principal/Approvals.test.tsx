import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, type AxiosResponse } from 'axios';

const principalPortalService = vi.hoisted(() => ({
  getPendingAssessments: vi.fn(),
  getPendingLeaveRequests: vi.fn(),
  approveAssessment: vi.fn(),
  approveLeaveRequest: vi.fn(),
  denyLeaveRequest: vi.fn(),
  partiallyApproveLeaveRequest: vi.fn(),
}));
const toastSuccess = vi.hoisted(() => vi.fn());
const toastError = vi.hoisted(() => vi.fn());

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/api/principal-portal', () => ({
  principalPortalService,
}));

vi.mock('sonner', () => ({
  toast: { success: toastSuccess, error: toastError },
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ error, retry }: any) => (
    <div data-testid="errorstate">
      {error instanceof Error ? error.message : 'Failed to load approvals'}
      {retry && <button onClick={retry}>Retry approvals</button>}
    </div>
  ),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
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

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/pages/principal/LeaveDenialAction', () => ({
  LeaveDenialAction: ({ onDeny }: { onDeny: (reason: string) => void }) => (
    <button onClick={() => onDeny('Coverage cannot be maintained')}>Deny with reason</button>
  ),
}));

vi.mock('@/pages/principal/LeavePartialAction', () => ({
  LeavePartialAction: ({ onPartial }: { onPartial: (days: string, reason: string) => void }) => (
    <button onClick={() => onPartial('2.5', 'Cover only for two days')}>Partial with days</button>
  ),
}));

import Approvals from '@/pages/principal/Approvals';

const wrap = (ui: React.ReactElement) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
  );
};

describe('Approvals', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    principalPortalService.getPendingAssessments.mockResolvedValue([]);
    principalPortalService.getPendingLeaveRequests.mockResolvedValue([]);
    principalPortalService.approveAssessment.mockResolvedValue(undefined);
    principalPortalService.approveLeaveRequest.mockResolvedValue(undefined);
    principalPortalService.denyLeaveRequest.mockResolvedValue(undefined);
    principalPortalService.partiallyApproveLeaveRequest.mockResolvedValue(undefined);
  });

  it('renders without crashing', () => {
    const { container } = wrap(<Approvals />);
    expect(container).toBeTruthy();
  });

  it('describes and labels the submitted-to-verified action honestly', async () => {
    principalPortalService.getPendingAssessments.mockResolvedValue([{
      id: 'assessment-1',
      name: 'Submitted Midterm',
      type: 'exam',
      max_marks: 100,
      due_date: null,
      is_published: false,
      created_at: '2026-01-01T00:00:00.000Z',
      terms: { name: 'Term 1' },
    }]);

    const { findByText, getByText, queryByText } = wrap(<Approvals />);
    await findByText('Submitted Midterm');

    expect(getByText('Verify')).toBeInTheDocument();
    expect(queryByText('Publish')).not.toBeInTheDocument();
    fireEvent.click(getByText('Verify'));

    await waitFor(() => {
      expect(principalPortalService.approveAssessment).toHaveBeenCalledWith(
        't1',
        'assessment-1',
      );
      expect(toastSuccess).toHaveBeenCalledWith('Assessment verified successfully');
    });
  });

  it('surfaces and retries approval load failures instead of showing All clear', async () => {
    principalPortalService.getPendingAssessments.mockRejectedValue(
      new Error('Assessments unavailable'),
    );

    const { findByTestId, getByText, queryByText } = wrap(<Approvals />);
    await findByTestId('errorstate');

    expect(getByText('Assessments unavailable')).toBeInTheDocument();
    expect(queryByText('All clear')).not.toBeInTheDocument();
    fireEvent.click(getByText('Retry approvals'));
    await waitFor(() => {
      expect(principalPortalService.getPendingAssessments).toHaveBeenCalledTimes(2);
      expect(principalPortalService.getPendingLeaveRequests).toHaveBeenCalledTimes(2);
    });
  });

  it('forwards the approver-authored denial reason to the service', async () => {
    principalPortalService.getPendingLeaveRequests.mockResolvedValue([{
      id: 'leave-1',
      start_date: '2026-09-01',
      end_date: '2026-09-03',
      leave_type: 'annual',
      reason_category: 'FAMILY',
      status: 'pending',
      version: 6,
      created_at: '2026-08-20T00:00:00.000Z',
      staff: { profiles: { full_name: 'Jane Lecturer' } },
    }]);

    const { findByText } = wrap(<Approvals />);
    expect(await findByText('FAMILY')).toBeInTheDocument();
    fireEvent.click(await findByText('Deny with reason'));

    await waitFor(() => {
      expect(principalPortalService.denyLeaveRequest).toHaveBeenCalledWith(
        't1',
        'leave-1',
        'u1',
        'Coverage cannot be maintained',
        expect.any(String),
        6,
      );
    });
  });

  it('approves with the version the list carried (live page to /decisions)', async () => {
    principalPortalService.getPendingLeaveRequests.mockResolvedValue([{
      id: 'leave-2',
      start_date: '2026-09-01',
      end_date: '2026-09-03',
      leave_type: 'annual',
      reason_category: 'FAMILY',
      status: 'pending',
      version: 9,
      created_at: '2026-08-20T00:00:00.000Z',
      staff: { profiles: { full_name: 'Jane Lecturer' } },
    }]);

    const { findByText } = wrap(<Approvals />);
    fireEvent.click(await findByText('Approve'));

    await waitFor(() => {
      expect(principalPortalService.approveLeaveRequest).toHaveBeenCalledWith(
        't1',
        'leave-2',
        'u1',
        expect.any(String),
        9,
      );
    });
  });

  const pendingLeave = (id: string, version: number) => ({
    id,
    start_date: '2026-09-01',
    end_date: '2026-09-03',
    leave_type: 'annual',
    reason_category: 'FAMILY',
    status: 'pending',
    version,
    created_at: '2026-08-20T00:00:00.000Z',
    staff: { profiles: { full_name: 'Jane Lecturer' } },
  });

  it('sends a PARTIAL decision with approved_days and the reviewed version', async () => {
    principalPortalService.getPendingLeaveRequests.mockResolvedValue([pendingLeave('leave-3', 11)]);

    const { findByText } = wrap(<Approvals />);
    fireEvent.click(await findByText('Partial with days'));

    await waitFor(() => {
      expect(principalPortalService.partiallyApproveLeaveRequest).toHaveBeenCalledWith(
        't1',
        'leave-3',
        'u1',
        '2.5',
        'Cover only for two days',
        expect.any(String),
        11,
      );
    });
  });

  it('reloads the queue and says why when the version is stale (409)', async () => {
    principalPortalService.getPendingLeaveRequests.mockResolvedValue([pendingLeave('leave-4', 2)]);
    principalPortalService.approveLeaveRequest.mockRejectedValue(
      new AxiosError('conflict', 'ERR_BAD_REQUEST', undefined, undefined, { status: 409 } as AxiosResponse),
    );

    const { findByText } = wrap(<Approvals />);
    fireEvent.click(await findByText('Approve'));

    await waitFor(() => {
      expect(toastError).toHaveBeenCalledWith(expect.stringContaining('changed since you opened it'));
      expect(principalPortalService.getPendingLeaveRequests).toHaveBeenCalledTimes(2);
    });
  });

  it('keeps the decision intent per request version: a retry reuses it, a new version mints another', async () => {
    principalPortalService.getPendingLeaveRequests.mockResolvedValue([pendingLeave('leave-5', 3)]);
    principalPortalService.approveLeaveRequest.mockRejectedValueOnce(new Error('timeout'));

    const { findByText } = wrap(<Approvals />);
    fireEvent.click(await findByText('Approve'));
    await waitFor(() => expect(toastError).toHaveBeenCalled());
    // the retry succeeds and the queue reloads with the request at a new version
    principalPortalService.getPendingLeaveRequests.mockResolvedValue([pendingLeave('leave-5', 4)]);
    fireEvent.click(await findByText('Approve'));
    await waitFor(() => expect(principalPortalService.approveLeaveRequest).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(principalPortalService.getPendingLeaveRequests.mock.calls.length).toBeGreaterThan(2));
    fireEvent.click(await findByText('Approve'));
    await waitFor(() => expect(principalPortalService.approveLeaveRequest).toHaveBeenCalledTimes(3));

    const [first, second, third] = principalPortalService.approveLeaveRequest.mock.calls;
    expect(first[3]).toBe(second[3]);
    expect([first[4], second[4], third[4]]).toEqual([3, 3, 4]);
    expect(third[3]).not.toBe(first[3]);
  });
});
