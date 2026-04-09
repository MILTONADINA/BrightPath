/**
 * Tests for Staff page
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  useSearchParams: () => [new URLSearchParams(), vi.fn()],
  Link: (p: any) => <a {...p} />,
}));

vi.mock('@/hooks/useStaff', () => ({
  useStaffStats: () => ({ data: { totalStaff: 25, teachers: 18, admin: 4, support: 3 } }),
}));

vi.mock('@/hooks/useCapabilities', () => ({
  useCapabilities: () => ({ canPerformAction: () => true }),
}));

vi.mock('@/components/staff/StaffDirectoryTab', () => ({
  StaffDirectoryTab: () => <div data-testid="staff-directory-tab">Staff Directory</div>,
}));

vi.mock('@/components/staff/DepartmentsTab', () => ({
  DepartmentsTab: () => <div data-testid="departments-tab">Departments</div>,
}));

vi.mock('@/components/staff/TeacherAssignmentsTab', () => ({
  TeacherAssignmentsTab: () => <div data-testid="assignments-tab">Assignments</div>,
}));

vi.mock('@/components/admin/InviteUserDialog', () => ({
  InviteUserDialog: ({ open }: any) => open ? <div data-testid="invite-dialog">Invite</div> : null,
}));

import Staff from '@/pages/Staff';

describe('Staff page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crash', () => {
    render(<Staff />);
    expect(screen.getByText('Staff Management')).toBeInTheDocument();
  });

  it('shows page description', () => {
    render(<Staff />);
    expect(screen.getByText('Manage staff directory, departments, and teacher assignments')).toBeInTheDocument();
  });

  it('displays stat cards with values', () => {
    render(<Staff />);
    expect(screen.getByText('Total Staff')).toBeInTheDocument();
    expect(screen.getByText('Teachers')).toBeInTheDocument();
    expect(screen.getByText('25')).toBeInTheDocument();
    expect(screen.getByText('18')).toBeInTheDocument();
  });

  it('shows tab triggers', () => {
    render(<Staff />);
    // Multiple "Staff Directory" spans exist (responsive), so check at least one
    expect(screen.getAllByText('Staff Directory').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Departments').length).toBeGreaterThan(0);
  });

  it('shows invite tab when user can manage staff', () => {
    render(<Staff />);
    expect(screen.getAllByText('Invite Users').length).toBeGreaterThan(0);
  });

  it('renders StaffDirectoryTab by default', () => {
    render(<Staff />);
    expect(screen.getByTestId('staff-directory-tab')).toBeInTheDocument();
  });
});
