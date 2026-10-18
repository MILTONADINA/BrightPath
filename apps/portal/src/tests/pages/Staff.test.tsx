/**
 * Tests for Staff page
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';

const mockSetSearchParams = vi.fn();
let mockSearchParams = new URLSearchParams();
const mockCanPerformAction = vi.fn(() => true);
const mockStaffDirectoryTab = vi.fn(() => <div data-testid="staff-directory-tab">Staff Directory</div>);
const statsState = vi.hoisted(() => ({
  current: {
    data: { totalStaff: 25, teachers: 18, nonTeaching: 7 },
    error: null as Error | null,
    refetch: vi.fn(),
  },
}));

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  useSearchParams: () => [mockSearchParams, mockSetSearchParams],
  Link: (p: any) => <a {...p} />,
}));

vi.mock('@/hooks/useStaff', () => ({
  useStaffStats: () => statsState.current,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title }: { title: string }) => <div data-testid="stats-error">{title}</div>,
}));

vi.mock('@/hooks/useCapabilities', () => ({
  useCapabilities: () => ({ canPerformAction: mockCanPerformAction }),
}));

vi.mock('@/components/staff/StaffDirectoryTab', () => ({
  StaffDirectoryTab: (props: unknown) => mockStaffDirectoryTab(props),
}));

vi.mock('@/components/staff/DepartmentsTab', () => ({
  DepartmentsTab: () => <div data-testid="departments-tab">Departments</div>,
}));

vi.mock('@/components/staff/TeacherAssignmentsTab', () => ({
  TeacherAssignmentsTab: () => <div data-testid="assignments-tab">Assignments</div>,
}));

import Staff from '@/pages/Staff';

describe('Staff page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams = new URLSearchParams();
    statsState.current = {
      data: { totalStaff: 25, teachers: 18, nonTeaching: 7 },
      error: null,
      refetch: vi.fn(),
    };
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

  // INV-TRUTH-002: the backend exposes one nonTeaching count and no support
  // classification, so the UI must not manufacture a fourth measurement.
  it('labels the real non-teaching count and renders no invented support card', () => {
    render(<Staff />);
    expect(screen.getByText('Non-teaching')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(screen.queryByText('Support')).toBeNull();
    expect(screen.queryByText('Admin')).toBeNull();
  });

  it('renders a distinct error panel instead of zero staff totals on failure', () => {
    statsState.current = { data: undefined as never, error: new Error('stats outage'), refetch: vi.fn() };
    render(<Staff />);
    expect(screen.getByTestId('stats-error')).toHaveTextContent('Failed to load staff totals');
    expect(screen.queryByText('Total Staff')).toBeNull();
  });

  it('shows tab triggers', () => {
    render(<Staff />);
    // Multiple "Staff Directory" spans exist (responsive), so check at least one
    expect(screen.getAllByText('Staff Directory').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Departments').length).toBeGreaterThan(0);
  });

  it('does not duplicate the directory add-staff workflow in another tab', () => {
    render(<Staff />);
    expect(screen.queryByText('Invite Users')).not.toBeInTheDocument();
    expect(screen.queryByText('Add Staff')).not.toBeInTheDocument();
  });

  it('opens the directory create dialog for an authorized invite quick action', async () => {
    mockSearchParams = new URLSearchParams('action=invite');

    render(<Staff />);

    await waitFor(() => {
      expect(mockStaffDirectoryTab).toHaveBeenLastCalledWith(
        expect.objectContaining({ createDialogRequest: 1 }),
      );
    });
    expect(mockCanPerformAction).toHaveBeenCalledWith('create_staff');
    expect(mockSetSearchParams).toHaveBeenCalledWith({});
  });

  it('renders StaffDirectoryTab by default', () => {
    render(<Staff />);
    expect(screen.getByTestId('staff-directory-tab')).toBeInTheDocument();
  });
});
