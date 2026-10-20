import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { isLeaveApproved, leaveReasonText, leaveStatusLabel } from '@/pages/hr/leaveRequestDisplay';

const rows = [
  { id: 'r1', staff_id: 's1', leave_type: 'sick', start_date: '2026-08-18', end_date: '2026-08-19', days_requested: 2, reason_category: 'medical', status: 'partially_approved', created_at: '2026-08-01' },
  { id: 'r2', staff_id: 's2', leave_type: 'annual', start_date: '2026-09-01', end_date: '2026-09-02', days_requested: 2, reason_category: 'family', status: 'pending', created_at: '2026-08-02' },
];

vi.mock('@/hooks/useLeave', () => ({
  useLeaveRequests: () => ({ data: rows, isLoading: false, error: null }),
  useApproveLeave: () => ({ mutate: vi.fn() }),
  useRejectLeave: () => ({ mutate: vi.fn() }),
}));

import LeaveManagementDashboard from '@/pages/hr/LeaveManagementDashboard';

describe('leave display rules', () => {
  it('falls back to the category when a manager is sent no free-text reason', () => {
    expect(leaveReasonText({ reason_category: 'medical' })).toBe('medical');
    expect(leaveReasonText({ reason: '', reason_category: 'medical' })).toBe('medical');
    expect(leaveReasonText({ reason: 'flu', reason_category: 'medical' })).toBe('flu');
    expect(leaveReasonText({})).toBe('-');
  });

  it('shows a status as people read it, never snake_case', () => {
    expect(leaveStatusLabel('partially_approved')).toBe('partially approved');
    expect(leaveStatusLabel('pending')).toBe('pending');
  });

  it('counts partially_approved with the approved requests only', () => {
    expect(isLeaveApproved('approved')).toBe(true);
    expect(isLeaveApproved('partially_approved')).toBe(true);
    expect(isLeaveApproved('pending')).toBe(false);
  });

  it('dashboard shows the category and counts a partial decision as approved, with no actions', () => {
    render(<MemoryRouter><LeaveManagementDashboard /></MemoryRouter>);
    expect(screen.getByText('medical')).toBeTruthy();
    const approvedCard = screen.getByText('Approved').closest('div')?.parentElement;
    expect(approvedCard && within(approvedCard).getByText('1')).toBeTruthy();
    expect(screen.getAllByLabelText('Approve leave')).toHaveLength(1);
  });
});
