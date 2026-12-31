/**
 * Tests for StaffDirectoryTab component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// Mock hooks
const mockStaffRefetch = vi.fn();
let staffPageError: Error | null = null;
let forceEmptyStaffPage = false;
const mockStaffData = [
  {
    id: 'staff1',
    staff_number: 'EMP001',
    designation: 'senior_teacher',
    employee_type: 'full_time',
    department: 'Teaching',
    phone: '+254700000001',
    profiles: { full_name: 'John Doe', email: 'john@school.com' },
  },
  {
    id: 'staff2',
    staff_number: 'EMP002',
    designation: 'admin_officer',
    employee_type: 'contract',
    department: 'Admin',
    phone: '',
    profiles: { full_name: 'Jane Smith', email: 'jane@school.com' },
  },
  {
    id: 'staff3',
    staff_number: 'EMP003',
    designation: null,
    employee_type: null,
    department: 'Security',
    phone: '',
    profiles: { full_name: 'Bob Guard', email: 'bob@school.com' },
  },
  {
    // Edge case: backend returned a row with no display-name relation.
    id: 'staff4',
    staff_number: '',
    designation: null,
    employee_type: null,
    department: null,
    phone: '',
    profiles: null,
  },
];
const mockUseStaffPage = vi.fn((params: {
  page?: number;
  limit?: number;
  search?: string;
  isTeachingStaff?: boolean;
} = {}) => {
  let data = forceEmptyStaffPage ? [] : [...mockStaffData];
  if (params.search) {
    const search = params.search.toLowerCase();
    data = data.filter((member) =>
      member.staff_number?.toLowerCase().includes(search)
      || member.designation?.toLowerCase().includes(search)
      || member.profiles?.full_name?.toLowerCase().includes(search));
  }
  if (params.isTeachingStaff === true) {
    data = data.filter((member) => member.id === 'staff1');
  } else if (params.isTeachingStaff === false) {
    data = data.filter((member) => member.id !== 'staff1');
  }
  return {
    data: {
      data,
      meta: {
        total: params.search || params.isTeachingStaff !== undefined ? data.length : 51,
        page: params.page ?? 1,
        limit: params.limit ?? 25,
      },
    },
    isLoading: false,
    error: staffPageError,
    refetch: mockStaffRefetch,
  };
});

vi.mock('@/hooks/queries/useStaff', () => ({
  useStaff: () => ({
    data: mockStaffData,
    isLoading: false,
  }),
  useStaffPage: (...args: Parameters<typeof mockUseStaffPage>) => mockUseStaffPage(...args),
  useDepartments: () => ({
    data: [
      { id: 'd1', name: 'Teaching' },
      { id: 'd2', name: 'Admin' },
    ],
  }),
  useCreateStaff: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
  useUpdateStaff: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
}));

const hireEntry = vi.hoisted(() => ({ admitted: true }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: (id: string) => id === 'BP-GRANT-ISSUE-001' && hireEntry.admitted,
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'school-1' }),
}));
vi.mock('@/components/staff/HireExistingMemberDialog', () => ({
  HireExistingMemberDialog: ({ open, schoolId }: { open: boolean; schoolId: string }) =>
    open ? React.createElement('div', { 'data-testid': 'hire-member-dialog' }, schoolId) : null,
}));

// Mock child components
vi.mock('@/components/staff/StaffDialog', () => ({
  CreateStaffDialog: ({ open, onOpenChange, staff }: { open: boolean; onOpenChange: (v: boolean) => void; staff?: unknown }) =>
    open ? React.createElement('div', { 'data-testid': 'create-staff-dialog' },
      React.createElement('button', { onClick: () => onOpenChange(false) }, 'Close Dialog'),
      staff ? React.createElement('span', null, 'Editing') : React.createElement('span', null, 'Creating'),
    ) : null,
}));

vi.mock('@/components/ui/confirmation-dialog', () => ({
  ConfirmationDialog: ({ open, onConfirm, title }: { open: boolean; onConfirm: () => void; title: string }) =>
    open ? React.createElement('div', { 'data-testid': 'confirm-dialog' },
      React.createElement('span', null, title),
      React.createElement('button', { 'data-testid': 'confirm-delete', onClick: onConfirm }, 'Confirm'),
    ) : null,
}));

vi.mock('@/components/staff/staffUtils', () => ({
  getInitials: (name: string) => name.split(' ').map((n: string) => n[0]).join(''),
}));

import { StaffDirectoryTab } from '@/components/staff/StaffDirectoryTab';

describe('StaffDirectoryTab', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    staffPageError = null;
    forceEmptyStaffPage = false;
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  });

  it('renders authorization/query failures distinctly from an empty school', () => {
    staffPageError = new Error('403 deputy denied');
    renderTab();
    expect(screen.getByText('Failed to load staff')).toBeTruthy();
    expect(screen.queryByText(/No staff members found/)).toBeNull();
    expect(screen.queryByText('John Doe')).toBeNull();
  });

  it('still renders the legitimate empty-school state after a successful response', () => {
    forceEmptyStaffPage = true;
    renderTab();
    expect(screen.getByText(/No staff members found/)).toBeTruthy();
    expect(screen.queryByText('Failed to load staff')).toBeNull();
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const renderTab = (props = {}) => {
    return render(
      React.createElement(
        MuiThemeProvider,
        { theme: lightTheme },
        React.createElement(
          QueryClientProvider,
          { client: queryClient },
          React.createElement(StaffDirectoryTab, props),
        ),
      ),
    );
  };

  it('renders staff directory title', () => {
    renderTab();
    expect(screen.getByText('Staff Directory')).toBeTruthy();
  });

  it('renders all staff members', () => {
    renderTab();
    expect(screen.getByText('John Doe')).toBeTruthy();
    expect(screen.getByText('Jane Smith')).toBeTruthy();
    expect(screen.getByText('Bob Guard')).toBeTruthy();
  });

  it('displays employee numbers', () => {
    renderTab();
    expect(screen.getByText('ID: EMP001')).toBeTruthy();
    expect(screen.getByText('ID: EMP002')).toBeTruthy();
  });

  it('displays designation badges', () => {
    renderTab();
    expect(screen.getByText('senior teacher')).toBeTruthy();
  });

  it('displays employee type badges', () => {
    renderTab();
    expect(screen.getByText('full_time')).toBeTruthy();
    expect(screen.getByText('contract')).toBeTruthy();
  });

  it('displays department names', () => {
    renderTab();
    expect(screen.getByText('Teaching')).toBeTruthy();
    expect(screen.getByText('Admin')).toBeTruthy();
  });

  it('displays contact information', () => {
    renderTab();
    expect(screen.getByText('john@school.com')).toBeTruthy();
    expect(screen.getByText('+254700000001')).toBeTruthy();
  });

  it('shows dash for missing designation', () => {
    renderTab();
    // Bob Guard has no designation — should show dash
    const dashes = screen.getAllByText('\u2014');
    expect(dashes.length).toBeGreaterThan(0);
  });

  it('filters staff by search query', () => {
    renderTab();
    const searchInput = screen.getByPlaceholderText(/search by name/i);
    fireEvent.change(searchInput, { target: { value: 'John' } });
    expect(screen.getByText('John Doe')).toBeTruthy();
    expect(screen.queryByText('Jane Smith')).toBeNull();
  });

  it('uses server search instead of filtering only the first staff page', async () => {
    renderTab();
    const searchInput = screen.getByPlaceholderText(/search by name/i);

    fireEvent.change(searchInput, { target: { value: 'EMP026' } });

    await waitFor(() => {
      expect(mockUseStaffPage).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 1, limit: 25, search: 'EMP026' }),
      );
    });
  });

  it('uses server pagination to request staff beyond the first 25', async () => {
    renderTab();

    fireEvent.click(screen.getByRole('button', { name: 'Go to page 2' }));

    await waitFor(() => {
      expect(mockUseStaffPage).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2, limit: 25 }),
      );
    });
  });

  it('filters staff by employee number', () => {
    renderTab();
    const searchInput = screen.getByPlaceholderText(/search by name/i);
    fireEvent.change(searchInput, { target: { value: 'EMP002' } });
    expect(screen.getByText('Jane Smith')).toBeTruthy();
    expect(screen.queryByText('John Doe')).toBeNull();
  });

  it('does not crash when server results include a missing profile name', () => {
    renderTab();
    const searchInput = screen.getByPlaceholderText(/search by name/i);
    expect(() => fireEvent.change(searchInput, { target: { value: 'john' } })).not.toThrow();
    // The matching member is still found and the null-field member is excluded.
    expect(screen.getByText('John Doe')).toBeTruthy();
    expect(screen.queryByText('ID: undefined')).toBeNull();
  });

  it('[D17-HIRE] Add opens the member picker, not a form with typed fields', () => {
    renderTab();
    const addButtons = screen.getAllByText('Add Staff Member');
    fireEvent.click(addButtons[0]);
    expect(screen.getByTestId('hire-member-dialog').textContent).toBe('school-1');
    expect(screen.queryByTestId('create-staff-dialog')).toBeNull();
  });

  it('opens the create dialog when the parent issues a new request', () => {
    const { rerender } = renderTab({ createDialogRequest: 0 });
    expect(screen.queryByTestId('hire-member-dialog')).toBeNull();

    rerender(
      React.createElement(
        MuiThemeProvider,
        { theme: lightTheme },
        React.createElement(
          QueryClientProvider,
          { client: queryClient },
          <StaffDirectoryTab createDialogRequest={1} />,
        ),
      ),
    );

    expect(screen.getByTestId('hire-member-dialog')).toBeTruthy();
  });

  it('[D17-HIRE] shows no Add button when the projection does not admit the administrator entry', () => {
    hireEntry.admitted = false;
    renderTab();
    expect(screen.queryByText('Add Staff Member')).toBeNull();
    hireEntry.admitted = true;
  });

  it('opens edit staff dialog', () => {
    renderTab();
    const editButtons = screen.getAllByLabelText('Edit staff member');
    fireEvent.click(editButtons[0]);
    expect(screen.getByTestId('create-staff-dialog')).toBeTruthy();
    expect(screen.getByText('Editing')).toBeTruthy();
  });

  it('offers no staff delete (feature 16 FR-001: DELETE /staff/:id is contained)', () => {
    renderTab();
    expect(screen.queryAllByLabelText('Delete staff member')).toHaveLength(0);
    expect(screen.getAllByLabelText('Edit staff member').length).toBeGreaterThan(0);
  });

  it('renders Add Staff Member button in empty state', () => {
    // Override the mock temporarily -- use a fresh render with empty data
    // Since vi.mock is hoisted, we test the empty case differently
    // The component filters locally, so clear search won't produce empty
    // Instead test the Add button is always rendered
    renderTab();
    const addButtons = screen.getAllByText('Add Staff Member');
    expect(addButtons.length).toBeGreaterThanOrEqual(1);
  });

  it('accepts initialRoleFilter prop', () => {
    renderTab({ initialRoleFilter: 'teacher' });
    // John Doe is in Teaching department, should appear
    expect(screen.getByText('John Doe')).toBeTruthy();
    // Jane Smith is in Admin, should be filtered out
    expect(screen.queryByText('Jane Smith')).toBeNull();
  });

  it.each(['admin', 'support'])('does not translate nonexistent %s staff into all non-teaching staff', (role) => {
    renderTab({ initialRoleFilter: role });
    expect(mockUseStaffPage).toHaveBeenLastCalledWith(
      expect.objectContaining({ isTeachingStaff: undefined }),
    );
  });

  it('re-applies the filter when initialRoleFilter prop changes after mount', () => {
    // Regression: the prop->state sync must run on every prop change, not just
    // on first mount (was a misused useState lazy initializer that never re-ran).
    const { rerender } = render(
      React.createElement(
        MuiThemeProvider,
        { theme: lightTheme },
        React.createElement(
          QueryClientProvider,
          { client: queryClient },
          <StaffDirectoryTab initialRoleFilter="teacher" />,
        ),
      ),
    );
    // Teaching filter: John Doe shown, Jane Smith (Admin) hidden
    expect(screen.getByText('John Doe')).toBeTruthy();
    expect(screen.queryByText('Jane Smith')).toBeNull();

    // Change the prop -> the effect must re-sync to the real non-teaching split.
    rerender(
      React.createElement(
        MuiThemeProvider,
        { theme: lightTheme },
        React.createElement(
          QueryClientProvider,
          { client: queryClient },
          <StaffDirectoryTab initialRoleFilter="non_teaching" />,
        ),
      ),
    );
    // Non-teaching filter: Jane Smith shown, John Doe (Teaching) hidden
    expect(screen.getByText('Jane Smith')).toBeTruthy();
    expect(screen.queryByText('John Doe')).toBeNull();
  });

  it('does not fabricate timetable counts absent from GET /staff', () => {
    renderTab();
    expect(screen.queryByText(/classes$/)).toBeNull();
    expect(screen.queryByText(/periods$/)).toBeNull();
  });
});
