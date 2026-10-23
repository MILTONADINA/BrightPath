import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// The HR pages are the live decision surface: the row's `version` must reach
// the mutation, because the backend refuses a decision without expected_version.
const spies = vi.hoisted(() => ({
  approveLeave: vi.fn(),
  rejectLeave: vi.fn(),
  approveRequest: vi.fn(),
  rejectRequest: vi.fn(),
  rows: [] as Array<Record<string, unknown>>,
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [{ role: 'admin' }], hasRole: () => true, user: { id: 'u1' } }),
}));
vi.mock('@/hooks/useLeave', () => ({
  useLeaveRequests: () => ({ data: spies.rows, isLoading: false, error: null }),
  useApproveLeave: () => ({ mutate: spies.approveLeave }),
  useRejectLeave: () => ({ mutate: spies.rejectLeave }),
}));
vi.mock('@/hooks/queries/useStaff', () => ({
  useLeaveRequests: () => ({ data: spies.rows, isLoading: false, error: null }),
  useApproveLeaveRequest: () => ({ mutate: spies.approveRequest }),
  useRejectLeaveRequest: () => ({ mutate: spies.rejectRequest }),
}));

import LeaveManagementDashboard from '@/pages/hr/LeaveManagementDashboard';
import StaffLeaveRequests from '@/pages/hr/StaffLeaveRequests';

const row = (id: string, version: number) => ({
  id, staff_id: 's1', leave_type: 'annual', start_date: '2026-06-01', end_date: '2026-06-03',
  days_requested: 3, days_count: 3, created_at: '2026-05-01T00:00:00Z', status: 'pending', version,
  staff: { id: 's1', staff_number: 'EMP-1', profiles: { full_name: 'Jane Smith' } },
});

const show = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>,
);

describe('live HR leave pages send the row version with every decision', () => {
  beforeEach(() => {
    Object.values(spies).forEach((s) => typeof s === 'function' && s.mockClear());
    spies.rows = [row('lr-1', 6)];
  });

  it('the dashboard approve and reject icons pass the row version', () => {
    show(<LeaveManagementDashboard />);
    fireEvent.click(screen.getByLabelText('Approve leave'));
    expect(spies.approveLeave).toHaveBeenCalledWith({ id: 'lr-1', version: 6 });
    fireEvent.click(screen.getByLabelText('Reject leave'));
    expect(spies.rejectLeave).toHaveBeenCalledWith({ id: 'lr-1', version: 6, reason: 'Denied' });
  });

  it('the staff leave queue approves with the version of the row that was opened', () => {
    show(<StaffLeaveRequests />);
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    const confirm = screen.getAllByRole('button', { name: /^Approve$/ }).pop() as HTMLElement;
    fireEvent.click(confirm);
    expect(spies.approveRequest).toHaveBeenCalledWith({ requestId: 'lr-1', version: 6 }, expect.anything());
  });

  it('the staff leave queue rejects with the version and the typed reason', () => {
    show(<StaffLeaveRequests />);
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'No cover' } });
    const confirm = screen.getAllByRole('button', { name: /^Reject$/ }).pop() as HTMLElement;
    fireEvent.click(confirm);
    expect(spies.rejectRequest).toHaveBeenCalledWith(
      { requestId: 'lr-1', version: 6, reason: 'No cover' },
      expect.anything(),
    );
  });
});
