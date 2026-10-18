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
  // REAL backend shape: the /staff/:id/assignments route returns
  // subject_assignments rows with include:{subjects,classes} and a
  // `teacher_user_id` — there is NO `staff`/`courses`/`class_sections` relation
  // and NO `is_primary` column on the table. The teacher name is resolved from
  // the staff list (useStaff) by matching assignment.teacher_user_id against
  // staff.user_id, and the name lives at staff.profiles.full_name.
  useStaffAssignments: (staffId: string) => ({
    data: staffId
      ? [
          {
            id: 'a1',
            teacher_user_id: 'u1',
            created_at: '2025-01-15T00:00:00Z',
            subjects: { name: 'Mathematics', code: 'MATH' },
            classes: { name: 'Grade 1A' },
          },
          {
            id: 'a2',
            teacher_user_id: 'u2',
            created_at: '2025-02-01T00:00:00Z',
            subjects: { name: 'English', code: 'ENG' },
            classes: { name: 'Grade 2B' },
          },
        ]
      : [],
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
  useAllStaffAssignments: () => ({
    data: [
      {
        id: 'a1',
        teacher_user_id: 'u1',
        created_at: '2025-01-15T00:00:00Z',
        subjects: { name: 'Mathematics', code: 'MATH' },
        classes: { name: 'Grade 1A' },
      },
      {
        id: 'a2',
        teacher_user_id: 'u2',
        created_at: '2025-02-01T00:00:00Z',
        subjects: { name: 'English', code: 'ENG' },
        classes: { name: 'Grade 2B' },
      },
    ],
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
  useRemoveSubjectAssignment: () => ({
    mutateAsync: mockDeleteMutation,
  }),
  // Real backend staff row shape: `profiles` is a SIBLING of `users`
  // (Prisma include `{ users: true, profiles: true }`), NOT users.profiles.
  // `user_id` is the FK that assignment.teacher_user_id points at.
  useAllStaff: () => ({
    data: [
      {
        id: 's1',
        user_id: 'u1',
        staff_number: 'EMP-001',
        users: { email: 'alice@school.test' },
        profiles: { full_name: 'Alice Teacher' },
      },
      {
        id: 's2',
        user_id: 'u2',
        staff_number: 'EMP-002',
        users: { email: 'bob@school.test' },
        profiles: { full_name: 'Bob Educator' },
      },
    ],
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
  useAssignSubject: () => ({
    mutateAsync: vi.fn().mockResolvedValue({}),
    isPending: false,
  }),
}));

vi.mock('@/hooks/useAcademicData', () => ({
  useCourses: () => ({ data: [] }),
  useClassSections: () => ({ data: [] }),
  useAcademicYears: () => ({ data: [] }),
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
  ConfirmationDialog: ({
    open,
    onConfirm,
    onOpenChange,
    title,
    description,
  }: {
    open: boolean;
    onConfirm: () => void;
    onOpenChange: (open: boolean) => void;
    title: string;
    description: string;
  }) =>
    open
      ? React.createElement(
          'div',
          { 'data-testid': 'confirm-dialog' },
          React.createElement('p', null, title),
          React.createElement('p', null, description),
          React.createElement(
            'button',
            { onClick: onConfirm, 'data-testid': 'confirm-btn' },
            'Confirm'
          ),
          React.createElement(
            'button',
            { onClick: () => onOpenChange(false), 'data-testid': 'cancel-confirm-btn' },
            'Cancel'
          )
        )
      : null,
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

  it('renders no Primary/Secondary badge (subject_assignments has no is_primary column)', () => {
    // The subject_assignments table has no `is_primary` column, so the row
    // renders neither a "Primary" nor a "Secondary" badge (nor a matching
    // table header). This asserts the current, backend-faithful behavior.
    renderTab();
    expect(screen.queryByText('Primary')).not.toBeInTheDocument();
    expect(screen.queryByText('Secondary')).not.toBeInTheDocument();
  });

  it('resolves teacher name in the table from the staff list by teacher_user_id', () => {
    // Regression: the assignment row has NO staff relation (only
    // teacher_user_id + subjects/classes). The teacher name is resolved from
    // the staff list (profiles.full_name, a SIBLING of users) by matching
    // assignment.teacher_user_id against staff.user_id.
    renderTab();
    // a1 → s1 (Alice), a2 → s2 (Bob): both resolved teacher names render.
    expect(screen.getAllByText('Alice Teacher').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Bob Educator').length).toBeGreaterThanOrEqual(1);
    // No "—" / "Unknown" fallback should be rendered for the resolved teachers.
    expect(screen.queryByText('Unknown')).not.toBeInTheDocument();
  });

  it('resolves teacher-filter dropdown names from staff.profiles.full_name (sibling of users)', () => {
    // The teacher-filter dropdown reads teacher.profiles.full_name directly off
    // the staff list — confirm it does not regress to "Unknown".
    renderTab();
    expect(screen.getAllByText('Alice Teacher').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Bob Educator').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('Unknown')).not.toBeInTheDocument();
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
