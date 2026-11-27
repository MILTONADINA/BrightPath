/**
 * Tests for Students page
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ hasRole: () => false, getCurrentOrganizationId: () => null }),
}));

const mockNavigate = vi.fn();
const truthState = { error: null as Error | null };
vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
  useSearchParams: () => [new URLSearchParams(), vi.fn()],
  Link: (p: any) => <a {...p} />,
}));

// useStudents resolves to the students ARRAY directly (hooks/queries/useStudents.ts
// returns result.students) — mirror that contract here so the page is tested
// against the real hook shape (FE-1 regression: page read `.data` off the array).
const mockUseStudents = vi.fn();
vi.mock('@/hooks/useStudents', () => ({
  useStudents: (params: unknown) => mockUseStudents(params),
  useStudentStats: () => ({ data: { total: 42, active: 38, suspended: 2, newThisMonth: 5 }, error: truthState.error, refetch: vi.fn() }),
  useUpdateStudentStatus: () => ({ mutateAsync: vi.fn() }),
}));

vi.mock('@/components/students/StudentDialog', () => ({
  AddStudentDialog: ({ open }: any) => open ? <div data-testid="add-student-dialog">Add Student Dialog</div> : null,
}));

vi.mock('@/components/students/EnrollStudentDialog', () => ({
  EnrollStudentDialog: ({ open }: any) => open ? <div data-testid="enroll-dialog">Enroll Dialog</div> : null,
}));

vi.mock('@/hooks/useExport', () => ({
  useExport: () => ({ exportStudents: vi.fn(), exportToCSV: vi.fn() }),
}));

vi.mock('@/components/ui/FeatureGate', () => ({
  FeatureGate: ({ children }: any) => <>{children}</>,
}));

vi.mock('@/components/students/StudentsTableSkeleton', () => ({
  StudentsTableSkeleton: () => <div data-testid="skeleton">Loading skeleton</div>,
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="read-error">read-error</div> }));

import Students from '@/pages/Students';

const makeStudent = (over: Record<string, unknown> = {}) => ({
  id: 's1',
  admission_number: 'ADM-001',
  first_name: 'Amani',
  last_name: 'Okoth',
  current_status: 'active',
  student_guardians: [
    { guardians: { first_name: 'Grace', last_name: 'Okoth', phone_primary: '+254700000001' } },
  ],
  // Mirrors GET /students: class is nested through class_sections.
  student_enrollments: [
    {
      id: 'enrollment-1',
      class_sections: {
        id: 'section-1',
        classes: { id: 'class-1', name: 'Grade 4 Blue' },
      },
    },
  ],
  ...over,
});

describe('Students page', () => {
  it('INV-TRUTH-001: does not render zero student KPIs on a stats outage', () => { truthState.error = new Error('offline'); render(<Students />); expect(screen.getByTestId('read-error')).toBeTruthy(); expect(screen.queryByText('Total Students')).toBeNull(); truthState.error = null; });
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseStudents.mockReturnValue({ data: [], isLoading: false, error: null });
  });

  it('renders without crash', () => {
    render(<Students />);
    expect(screen.getByText('Student Management')).toBeInTheDocument();
  });

  it('shows the page description', () => {
    render(<Students />);
    expect(screen.getByText('Manage student records, enrollments, and information')).toBeInTheDocument();
  });

  it('displays stat cards', () => {
    render(<Students />);
    expect(screen.getByText('Total Students')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.getByText('Suspended')).toBeInTheDocument();
    expect(screen.getByText('New This Month')).toBeInTheDocument();
  });

  it('displays stat values from hook', () => {
    render(<Students />);
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText('38')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
  });

  it('shows Add Student button', () => {
    render(<Students />);
    expect(screen.getByText('Add Student')).toBeInTheDocument();
  });

  it('shows Export button', () => {
    render(<Students />);
    expect(screen.getByText('Export')).toBeInTheDocument();
  });

  it('shows search input placeholder', () => {
    render(<Students />);
    expect(screen.getByPlaceholderText('Search students by name, ID, or guardian...')).toBeInTheDocument();
  });

  it('shows empty state when no students', () => {
    render(<Students />);
    expect(screen.getByText('No students found.')).toBeInTheDocument();
    expect(screen.getByText('Add your first student')).toBeInTheDocument();
  });

  it('shows Filters button', () => {
    render(<Students />);
    expect(screen.getByText('Filters')).toBeInTheDocument();
  });

  it('renders table rows from an array-shaped hook result (FE-1 regression)', () => {
    mockUseStudents.mockReturnValue({
      data: [makeStudent(), makeStudent({ id: 's2', admission_number: 'ADM-002', first_name: 'Brian', last_name: 'Mwangi' })],
      isLoading: false,
      error: null,
    });
    render(<Students />);
    expect(screen.getByText('Amani Okoth')).toBeInTheDocument();
    expect(screen.getByText('Brian Mwangi')).toBeInTheDocument();
    expect(screen.getByText('ADM-001')).toBeInTheDocument();
    expect(screen.queryAllByText('Grade 4 Blue')).toHaveLength(2);
    expect(screen.queryByText('No students found.')).not.toBeInTheDocument();
  });

  it('Filters button opens a status menu and narrows the list (R9-31)', () => {
    mockUseStudents.mockReturnValue({
      data: [
        makeStudent({ id: 's1', first_name: 'Amani', last_name: 'Okoth', current_status: 'active' }),
        makeStudent({ id: 's2', admission_number: 'ADM-002', first_name: 'Brian', last_name: 'Mwangi', current_status: 'suspended', student_guardians: [], student_enrollments: [] }),
      ],
      isLoading: false,
      error: null,
    });
    render(<Students />);
    // Both visible before filtering — proves the control is not just decorative.
    expect(screen.getByText('Amani Okoth')).toBeInTheDocument();
    expect(screen.getByText('Brian Mwangi')).toBeInTheDocument();

    // Open the (previously dead) Filters control and pick "Suspended".
    fireEvent.click(screen.getByText('Filters'));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Suspended' }));

    expect(screen.queryByText('Amani Okoth')).not.toBeInTheDocument();
    expect(screen.getByText('Brian Mwangi')).toBeInTheDocument();
  });

  it('filters the list client-side as the user types (FE-1 regression)', () => {
    mockUseStudents.mockReturnValue({
      data: [
        makeStudent(),
        makeStudent({ id: 's2', admission_number: 'ADM-002', first_name: 'Brian', last_name: 'Mwangi', student_guardians: [], student_enrollments: [] }),
      ],
      isLoading: false,
      error: null,
    });
    render(<Students />);
    // The hook is called without server-side filter params: GET /students
    // rejects `search`/`status`/`class_id` (whitelist validation), so the
    // page filters locally — see pages/studentsSearchFilter.ts.
    expect(mockUseStudents).toHaveBeenCalledWith(undefined);
    expect(screen.getByText('Amani Okoth')).toBeInTheDocument();
    expect(screen.getByText('Brian Mwangi')).toBeInTheDocument();

    const input = screen.getByPlaceholderText('Search students by name, ID, or guardian...');
    fireEvent.change(input, { target: { value: 'Amani' } });
    expect(screen.getByText('Amani Okoth')).toBeInTheDocument();
    expect(screen.queryByText('Brian Mwangi')).not.toBeInTheDocument();
  });
});
