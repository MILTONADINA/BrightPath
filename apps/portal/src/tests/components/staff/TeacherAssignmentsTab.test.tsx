/**
 * Tests for TeacherAssignmentsTab component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// Mock hooks
const mockDeleteMutation = vi.fn().mockResolvedValue({});
vi.mock('@/hooks/queries/useStaff', () => ({
  useStaffAssignments: (staffId: string) => ({
    data: staffId ? [
      {
        id: 'a1',
        is_primary: true,
        created_at: '2025-01-15T00:00:00Z',
        staff: { users: { profiles: { full_name: 'Alice Teacher' } } },
        courses: { name: 'Mathematics', code: 'MATH' },
        class_sections: { name: 'Grade 1A' },
      },
      {
        id: 'a2',
        is_primary: false,
        created_at: '2025-02-01T00:00:00Z',
        staff: { users: { profiles: { full_name: 'Bob Educator' } } },
        courses: { name: 'English', code: 'ENG' },
        class_sections: { name: 'Grade 2B' },
      },
    ] : [],
    isLoading: false,
  }),
  useRemoveSubjectAssignment: () => ({
    mutateAsync: mockDeleteMutation,
  }),
  useStaff: () => ({
    data: [
      { id: 's1', users: { profiles: { full_name: 'Alice Teacher' } } },
      { id: 's2', users: { profiles: { full_name: 'Bob Educator' } } },
    ],
  }),
  useAssignSubject: () => ({
    mutateAsync: vi.fn().mockResolvedValue({}),
    isPending: false,
  }),
}));

vi.mock('@/hooks/useAcademicData', () => ({
  useCourses: () => ({ data: [] }),
  useClassSections: () => ({ data: [] }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'user1', tenant_id: 'tenant1' },
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

// Mock ConfirmationDialog
vi.mock('@/components/ui/confirmation-dialog', () => ({
  ConfirmationDialog: ({ open, onConfirm, onOpenChange, title, description }: {
    open: boolean;
    onConfirm: () => void;
    onOpenChange: (open: boolean) => void;
    title: string;
    description: string;
  }) => open ? React.createElement('div', { 'data-testid': 'confirm-dialog' },
    React.createElement('p', null, title),
    React.createElement('p', null, description),
    React.createElement('button', { onClick: onConfirm, 'data-testid': 'confirm-btn' }, 'Confirm'),
    React.createElement('button', { onClick: () => onOpenChange(false), 'data-testid': 'cancel-confirm-btn' }, 'Cancel'),
  ) : null,
}));

import { TeacherAssignmentsTab } from '@/components/staff/TeacherAssignmentsTab';

describe('TeacherAssignmentsTab', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  function renderTab() {
    return render(
      <QueryClientProvider client={queryClient}>
        <MuiThemeProvider theme={lightTheme}>
          <TeacherAssignmentsTab />
        </MuiThemeProvider>
      </QueryClientProvider>
    );
  }

  it('renders the title', () => {
    renderTab();
    expect(screen.getByText('Teacher Course Assignments')).toBeInTheDocument();
  });

  it('renders Assign Teacher button', () => {
    renderTab();
    expect(screen.getAllByText('Assign Teacher').length).toBeGreaterThanOrEqual(1);
  });

  it('renders assignment table with data', () => {
    renderTab();
    expect(screen.getByText('Mathematics')).toBeInTheDocument();
    expect(screen.getByText('English')).toBeInTheDocument();
  });

  it('shows course code in assignment row', () => {
    renderTab();
    expect(screen.getByText('MATH')).toBeInTheDocument();
    expect(screen.getByText('ENG')).toBeInTheDocument();
  });

  it('shows class section name', () => {
    renderTab();
    expect(screen.getByText('Grade 1A')).toBeInTheDocument();
    expect(screen.getByText('Grade 2B')).toBeInTheDocument();
  });

  it('shows Primary badge for primary assignment', () => {
    renderTab();
    // "Primary" appears as both table header and badge value
    const primaryElements = screen.getAllByText('Primary');
    expect(primaryElements.length).toBeGreaterThanOrEqual(2); // header + badge
    expect(screen.getByText('Secondary')).toBeInTheDocument();
  });

  it('shows teacher name', () => {
    renderTab();
    expect(screen.getByText('Alice Teacher')).toBeInTheDocument();
  });

  it('shows table headers', () => {
    renderTab();
    expect(screen.getByText('Teacher')).toBeInTheDocument();
    expect(screen.getByText('Course')).toBeInTheDocument();
    expect(screen.getByText('Class')).toBeInTheDocument();
    expect(screen.getByText('Assigned')).toBeInTheDocument();
  });

  it('shows delete button for each assignment', () => {
    renderTab();
    const deleteButtons = screen.getAllByLabelText('Delete assignment');
    expect(deleteButtons.length).toBe(2);
  });

  it('opens confirmation dialog on delete click', () => {
    renderTab();
    const deleteButtons = screen.getAllByLabelText('Delete assignment');
    fireEvent.click(deleteButtons[0]);
    expect(screen.getByTestId('confirm-dialog')).toBeInTheDocument();
    expect(screen.getByText('Remove Teacher Assignment')).toBeInTheDocument();
  });

  it('calls deleteMutation when confirmed', async () => {
    renderTab();
    const deleteButtons = screen.getAllByLabelText('Delete assignment');
    fireEvent.click(deleteButtons[0]);
    fireEvent.click(screen.getByTestId('confirm-btn'));
    await waitFor(() => {
      expect(mockDeleteMutation).toHaveBeenCalledWith('a1');
    });
  });

  it('shows assignment date', () => {
    renderTab();
    // Date formatted by toLocaleDateString
    const dateStr = new Date('2025-01-15T00:00:00Z').toLocaleDateString();
    expect(screen.getByText(dateStr)).toBeInTheDocument();
  });
});
