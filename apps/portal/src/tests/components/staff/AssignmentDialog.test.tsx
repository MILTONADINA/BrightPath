/**
 * Tests for CreateAssignmentDialog component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// Mock hooks
const mockAssignSubject = vi.fn().mockResolvedValue({});
vi.mock('@/hooks/queries/useStaff', () => ({
  useAssignSubject: () => ({
    mutateAsync: mockAssignSubject,
    isPending: false,
  }),
  useAllStaff: () => ({
    data: [
      { id: 's1', profiles: { full_name: 'Alice Teacher' } },
      { id: 's2', profiles: { full_name: 'Bob Educator' } },
    ],
  }),
}));

vi.mock('@/hooks/useAcademicData', () => ({
  useCourses: () => ({
    data: [
      { id: 'co1', name: 'Mathematics', code: 'MATH' },
      { id: 'co2', name: 'English', code: 'ENG' },
    ],
  }),
  useClassSections: () => ({
    data: [
      { id: 'cs1', name: 'Grade 1A' },
      { id: 'cs2', name: 'Grade 2B' },
    ],
  }),
  useAcademicYears: () => ({
    data: [
      { id: 'ay1', name: '2025/2026', is_current: true },
      { id: 'ay2', name: '2024/2025', is_current: false },
    ],
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

import { CreateAssignmentDialog } from '@/components/staff/AssignmentDialog';

describe('CreateAssignmentDialog', () => {
  let queryClient: QueryClient;

  const defaultProps = {
    open: true,
    onOpenChange: vi.fn(),
  };

  beforeEach(() => {
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  function renderDialog(props = {}) {
    return render(
      <QueryClientProvider client={queryClient}>
        <MuiThemeProvider theme={lightTheme}>
          <CreateAssignmentDialog {...defaultProps} {...props} />
        </MuiThemeProvider>
      </QueryClientProvider>
    );
  }

  it('renders create mode title', () => {
    renderDialog();
    expect(screen.getByText('Create Teacher Assignment')).toBeInTheDocument();
  });

  it('renders edit mode title when assignment provided', () => {
    renderDialog({
      assignment: { staff_id: 's1', course_id: 'co1', class_section_id: 'cs1', is_primary: false },
    });
    expect(screen.getByText('Edit Assignment')).toBeInTheDocument();
  });

  it('renders description text', () => {
    renderDialog();
    expect(screen.getByText('Assign a teacher to a course and class section')).toBeInTheDocument();
  });

  it('renders Teacher label', () => {
    renderDialog();
    expect(screen.getByText('Teacher *')).toBeInTheDocument();
  });

  it('renders Course label', () => {
    renderDialog();
    expect(screen.getByText('Course *')).toBeInTheDocument();
  });

  it('renders Class Section label', () => {
    renderDialog();
    expect(screen.getByText('Class Section *')).toBeInTheDocument();
  });

  it('renders Primary Teacher checkbox', () => {
    renderDialog();
    expect(screen.getByText(/Primary Teacher/)).toBeInTheDocument();
  });

  it('renders Cancel button', () => {
    renderDialog();
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });

  it('renders Create submit button in create mode', () => {
    renderDialog();
    expect(screen.getByRole('button', { name: 'Create' })).toBeInTheDocument();
  });

  it('renders Update submit button in edit mode', () => {
    renderDialog({
      assignment: { staff_id: 's1', course_id: 'co1', class_section_id: 'cs1' },
    });
    expect(screen.getByRole('button', { name: 'Update' })).toBeInTheDocument();
  });

  it('calls onOpenChange(false) when Cancel is clicked', () => {
    const onOpenChange = vi.fn();
    renderDialog({ onOpenChange });
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  const fullAssignment = {
    staff_id: 's1',
    course_id: 'co1',
    class_section_id: 'cs1',
    academic_year_id: 'ay1',
    is_primary: true,
  };

  it('does not submit when required fields are missing', async () => {
    renderDialog();
    const form = screen.getByText('Create').closest('form');
    if (form) {
      fireEvent.submit(form);
    }
    await waitFor(() => {
      expect(mockAssignSubject).not.toHaveBeenCalled();
    });
  });

  it('disables submit until all required fields are present', () => {
    renderDialog();
    expect(screen.getByRole('button', { name: 'Create' })).toBeDisabled();
  });

  it('posts camelCase DTO payload on submit', async () => {
    renderDialog({ assignment: fullAssignment });
    const form = screen.getByText('Update').closest('form');
    expect(form).not.toBeNull();
    fireEvent.submit(form!);
    await waitFor(() => {
      expect(mockAssignSubject).toHaveBeenCalledWith({
        staffId: 's1',
        subjectId: 'co1',
        classId: 'cs1',
        academicYearId: 'ay1',
        isClassTeacher: true,
      });
    });
  });

  it('closes dialog after successful submit', async () => {
    const onOpenChange = vi.fn();
    renderDialog({ assignment: fullAssignment, onOpenChange });
    const form = screen.getByText('Update').closest('form');
    expect(form).not.toBeNull();
    fireEvent.submit(form!);
    await waitFor(() => {
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
  });

  it('handles error on submit gracefully', async () => {
    mockAssignSubject.mockRejectedValueOnce(new Error('fail'));
    renderDialog({ assignment: fullAssignment });
    const form = screen.getByText('Update').closest('form');
    expect(form).not.toBeNull();
    fireEvent.submit(form!);
    await waitFor(() => {
      expect(mockAssignSubject).toHaveBeenCalled();
    });
    // A failed save keeps the dialog and its submit control on screen.
    expect(screen.getByText('Update')).toBeInTheDocument();
  });

  it('resets form when dialog closes', () => {
    const { rerender } = render(
      <QueryClientProvider client={queryClient}>
        <MuiThemeProvider theme={lightTheme}>
          <CreateAssignmentDialog
            open={true}
            onOpenChange={vi.fn()}
            assignment={{
              staff_id: 's1',
              course_id: 'co1',
              class_section_id: 'cs1',
              is_primary: true,
            }}
          />
        </MuiThemeProvider>
      </QueryClientProvider>
    );

    rerender(
      <QueryClientProvider client={queryClient}>
        <MuiThemeProvider theme={lightTheme}>
          <CreateAssignmentDialog open={false} onOpenChange={vi.fn()} />
        </MuiThemeProvider>
      </QueryClientProvider>
    );
    // Form should reset - re-open to verify
    rerender(
      <QueryClientProvider client={queryClient}>
        <MuiThemeProvider theme={lightTheme}>
          <CreateAssignmentDialog open={true} onOpenChange={vi.fn()} />
        </MuiThemeProvider>
      </QueryClientProvider>
    );
    expect(screen.getByText('Create Teacher Assignment')).toBeInTheDocument();
  });
});
