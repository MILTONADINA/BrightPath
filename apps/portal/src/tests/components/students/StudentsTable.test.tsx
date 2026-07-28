/**
 * Tests for StudentsTable component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// Mock react-router-dom
const mockNavigate = vi.fn();
vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
}));

// Mock useIsMobile
const mockMediaQuery = { isMobile: false };
vi.mock('@/hooks/useMediaQuery', () => ({
  useIsMobile: () => mockMediaQuery.isMobile,
}));

// Mock students data — the REAL GET /students wire shape (STUDENTS_LIST_SELECT):
// the class is nested student_enrollments[].class_sections.classes, the status
// column is `current_status`, and the student's own email/phone are NOT
// projected (PII clamp) — contact comes from student_guardians.
const mockStudents = [
  {
    id: 'student1',
    firstName: 'John',
    lastName: 'Doe',
    first_name: 'John',
    last_name: 'Doe',
    admissionNumber: 'ADM001',
    admission_number: 'ADM001',
    current_status: 'active',
    student_enrollments: [
      { id: 'enr1', class_sections: { id: 'sec1', classes: { id: 'class1', name: 'Form 1A' } } },
    ],
    student_guardians: [
      {
        id: 'sg1',
        guardians: { id: 'g1', first_name: 'Mary', last_name: 'Doe', phone_primary: '+254700000001' },
      },
    ],
  },
  {
    id: 'student2',
    firstName: 'Jane',
    lastName: 'Smith',
    first_name: 'Jane',
    last_name: 'Smith',
    admissionNumber: 'ADM002',
    admission_number: 'ADM002',
    current_status: 'inactive',
    student_enrollments: [],
    student_guardians: [],
  },
  {
    id: 'student3',
    firstName: 'Bob',
    lastName: 'Wilson',
    first_name: 'Bob',
    last_name: 'Wilson',
    admissionNumber: 'ADM003',
    admission_number: 'ADM003',
    current_status: 'suspended',
    // Legacy already-flattened shape — the normaliser must still resolve it.
    student_enrollments: [{ id: 'enr3', classes: { id: 'class2', name: 'Form 2B' } }],
    student_guardians: null,
  },
];

const mockDeleteStudent = vi.fn();
const mockStudentsHook = {
  isLoading: false,
  error: null as Error | null,
  useStudentsReturn: null as unknown,
};

vi.mock('@/hooks/useStudents', () => ({
  // useStudents now returns the students array directly as `data`
  // (the queryFn returns result.students). The component reads it via
  // Array.isArray(studentsResult) ? studentsResult : [].
  useStudents: () => mockStudentsHook.useStudentsReturn ?? {
    data: mockStudents,
    isLoading: mockStudentsHook.isLoading,
    error: mockStudentsHook.error,
  },
  useDeleteStudent: () => ({
    mutate: mockDeleteStudent,
    isPending: false,
  }),
}));

// Mock child components
vi.mock('@/components/students/StudentCard', () => ({
  StudentCard: ({ student, onSelect, onDelete }: { student: { id: string; firstName: string; lastName: string }; onSelect: (id: string, checked: boolean) => void; onDelete: (id: string) => void }) =>
    React.createElement('div', { 'data-testid': `student-card-${student.id}` },
      React.createElement('span', null, `${student.firstName} ${student.lastName}`),
      React.createElement('button', { onClick: () => onDelete(student.id) }, 'Delete'),
    ),
}));

vi.mock('@/components/students/StudentsTableSkeleton', () => ({
  StudentsTableSkeleton: () => React.createElement('div', { 'data-testid': 'skeleton' }, 'Loading...'),
}));

vi.mock('@/components/students/StudentActionButtons', () => ({
  StudentActionButtons: ({ studentId, onView, onEdit, onDelete }: {
    studentId: string;
    onView: (id: string) => void;
    onEdit: (id: string) => void;
    onDelete: (id: string) => void;
  }) =>
    React.createElement('div', { 'data-testid': `actions-${studentId}` },
      React.createElement('button', { 'data-testid': `view-${studentId}`, onClick: () => onView(studentId) }, 'View'),
      React.createElement('button', { 'data-testid': `edit-${studentId}`, onClick: () => onEdit(studentId) }, 'Edit'),
      React.createElement('button', { 'data-testid': `delete-${studentId}`, onClick: () => onDelete(studentId) }, 'Delete'),
    ),
}));

vi.mock('@/components/shared/VirtualizedList', () => ({
  VirtualizedList: ({ items, renderItem }: { items: unknown[]; renderItem: (item: unknown) => React.ReactNode }) =>
    React.createElement('div', { 'data-testid': 'virtualized-list' },
      items.map((item: unknown) => renderItem(item)),
    ),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

import { StudentsTable } from '@/components/students/StudentsTable';

describe('StudentsTable', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    mockMediaQuery.isMobile = false;
    mockStudentsHook.isLoading = false;
    mockStudentsHook.error = null;
    mockStudentsHook.useStudentsReturn = null;
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const renderTable = (props = {}) => {
    return render(
      React.createElement(
        MuiThemeProvider,
        { theme: lightTheme },
        React.createElement(
          QueryClientProvider,
          { client: queryClient },
          React.createElement(StudentsTable, {
            searchQuery: '',
            ...props,
          }),
        ),
      ),
    );
  };

  it('renders table with student data', () => {
    renderTable();
    expect(screen.getByText('John Doe')).toBeTruthy();
    expect(screen.getByText('Jane Smith')).toBeTruthy();
    expect(screen.getByText('Bob Wilson')).toBeTruthy();
  });

  it('shows admission numbers', () => {
    renderTable();
    expect(screen.getByText('#ADM001')).toBeTruthy();
    expect(screen.getByText('#ADM002')).toBeTruthy();
  });

  it('shows table headers', () => {
    renderTable();
    expect(screen.getByText('Admission No.')).toBeTruthy();
    expect(screen.getByText('Name')).toBeTruthy();
    expect(screen.getByText('Status')).toBeTruthy();
    expect(screen.getByText('Actions')).toBeTruthy();
  });

  it('shows class from enrollments (nested class_sections.classes wire shape)', () => {
    renderTable();
    // Regression: the column used to read student_enrollments[0].classes, one
    // level too shallow, so every enrolled student rendered "N/A".
    expect(screen.getByText('Form 1A')).toBeTruthy();
    // Legacy already-flattened row still resolves via the fallback.
    expect(screen.getByText('Form 2B')).toBeTruthy();
  });

  it('filters by class id taken from class_sections.classes.id', () => {
    renderTable({ classFilter: 'class1' });
    expect(screen.getByText('John Doe')).toBeTruthy();
    // Regression: the class filter compared undefined !== classFilter for every
    // row, so choosing any class blanked the table.
    expect(screen.queryByText('Bob Wilson')).toBeNull();
    expect(screen.queryByText('Jane Smith')).toBeNull();
  });

  it('filters by the current_status column returned by the list endpoint', () => {
    renderTable({ statusFilter: 'suspended' });
    expect(screen.getByText('Bob Wilson')).toBeTruthy();
    expect(screen.queryByText('John Doe')).toBeNull();
  });

  it('shows the primary guardian name and phone (student email/phone are not projected)', () => {
    renderTable();
    expect(screen.getByText('Guardian')).toBeTruthy();
    expect(screen.getByText('Mary Doe')).toBeTruthy();
    expect(screen.getByText('+254700000001')).toBeTruthy();
  });

  it('shows N/A when no enrollments', () => {
    renderTable();
    const naElements = screen.getAllByText('N/A');
    expect(naElements.length).toBeGreaterThan(0);
  });

  it('shows status badges', () => {
    renderTable();
    expect(screen.getByText('Active')).toBeTruthy();
    expect(screen.getByText('Inactive')).toBeTruthy();
    expect(screen.getByText('Suspended')).toBeTruthy();
  });

  it('filters students by search query', () => {
    renderTable({ searchQuery: 'John' });
    expect(screen.getByText('John Doe')).toBeTruthy();
    expect(screen.queryByText('Jane Smith')).toBeNull();
  });

  it('filters by admission number', () => {
    renderTable({ searchQuery: 'ADM003' });
    expect(screen.getByText('Bob Wilson')).toBeTruthy();
    expect(screen.queryByText('John Doe')).toBeNull();
  });

  it('shows all students when search is empty', () => {
    renderTable({ searchQuery: '' });
    expect(screen.getByText('John Doe')).toBeTruthy();
    expect(screen.getByText('Jane Smith')).toBeTruthy();
    expect(screen.getByText('Bob Wilson')).toBeTruthy();
  });

  it('renders loading skeleton when isLoading', () => {
    mockStudentsHook.isLoading = true;
    renderTable();
    expect(screen.getByTestId('skeleton')).toBeTruthy();
  });

  it('renders error state with retry button', () => {
    mockStudentsHook.error = new Error('Network error');
    renderTable();
    expect(screen.getByText(/Failed to load students/)).toBeTruthy();
    expect(screen.getByText('Retry')).toBeTruthy();
  });

  it('shows error message text', () => {
    mockStudentsHook.error = new Error('Connection timeout');
    renderTable();
    expect(screen.getByText(/Connection timeout/)).toBeTruthy();
  });

  it('navigates to the canonical student detail route on view', () => {
    renderTable();
    fireEvent.click(screen.getByTestId('view-student1'));
    // Real route is /students/:id/details (shared.routes.tsx).
    expect(mockNavigate).toHaveBeenCalledWith('/students/student1/details');
  });

  it('navigates to the student detail route on edit', () => {
    renderTable();
    fireEvent.click(screen.getByTestId('edit-student1'));
    // Editing happens on the wired detail page; no separate /edit route exists.
    expect(mockNavigate).toHaveBeenCalledWith('/students/student1/details');
  });

  it('calls deleteStudent on delete action', () => {
    renderTable();
    fireEvent.click(screen.getByTestId('delete-student1'));
    expect(mockDeleteStudent).toHaveBeenCalledWith('student1');
  });

  it('renders checkbox column when onSelectionChange is provided', () => {
    const onSelectionChange = vi.fn();
    renderTable({ onSelectionChange });
    expect(screen.getByLabelText('Select all')).toBeTruthy();
  });

  it('does not render checkbox when onSelectionChange is not provided', () => {
    renderTable();
    expect(screen.queryByLabelText('Select all')).toBeNull();
  });

  it('renders mobile card view when isMobile', () => {
    mockMediaQuery.isMobile = true;
    renderTable();
    expect(screen.getByTestId('student-card-student1')).toBeTruthy();
    expect(screen.getByTestId('student-card-student2')).toBeTruthy();
  });

  it('has proper table accessibility attributes', () => {
    renderTable();
    expect(screen.getByRole('table')).toBeTruthy();
    expect(screen.getByLabelText('Students list')).toBeTruthy();
  });
});
