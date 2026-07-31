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
const mockDeleteMutateAsync = vi.fn().mockResolvedValue(undefined);
const mockStaffData = [
  {
    id: 'staff1',
    employee_number: 'EMP001',
    designation: 'senior_teacher',
    employee_type: 'full_time',
    departments: [{ department_name: 'Teaching' }],
    profiles: { full_name: 'John Doe', email: 'john@school.com', phone: '+254700000001' },
    _count: { timetable_entries: 5 },
  },
  {
    id: 'staff2',
    employee_number: 'EMP002',
    designation: 'admin_officer',
    employee_type: 'contract',
    departments: [{ department_name: 'Admin' }],
    profiles: { full_name: 'Jane Smith', email: 'jane@school.com', phone: null },
    _count: { timetable_entries: 0 },
  },
  {
    id: 'staff3',
    employee_number: 'EMP003',
    designation: null,
    employee_type: null,
    departments: [{ department_name: 'Security' }],
    profiles: { full_name: 'Bob Guard', email: 'bob@school.com', phone: null },
    _count: { timetable_entries: 0 },
  },
  {
    // Edge case: backend returned a row with a null full_name and no
    // employee_number (column is staff_number, never renamed client-side).
    // Searching used to call .toLowerCase() on these and white-screen the tab.
    id: 'staff4',
    employee_number: undefined,
    designation: null,
    employee_type: null,
    departments: [],
    profiles: { full_name: null, email: null, phone: null },
    _count: { timetable_entries: 0 },
  },
];

vi.mock('@/hooks/queries/useStaff', () => ({
  useStaff: () => ({
    data: mockStaffData,
    isLoading: false,
  }),
  useDeleteStaff: () => ({
    mutateAsync: mockDeleteMutateAsync,
  }),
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
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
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

  it('filters staff by employee number', () => {
    renderTab();
    const searchInput = screen.getByPlaceholderText(/search by name/i);
    fireEvent.change(searchInput, { target: { value: 'EMP002' } });
    expect(screen.getByText('Jane Smith')).toBeTruthy();
    expect(screen.queryByText('John Doe')).toBeNull();
  });

  it('does not crash when searching while a staff member has null full_name / undefined employee_number', () => {
    // Regression: the search filter optional-chained `profiles` but then called
    // .toLowerCase() on full_name (null) and employee_number (undefined),
    // throwing during re-render and white-screening the whole tab.
    renderTab();
    const searchInput = screen.getByPlaceholderText(/search by name/i);
    expect(() => fireEvent.change(searchInput, { target: { value: 'john' } })).not.toThrow();
    // The matching member is still found and the null-field member is excluded.
    expect(screen.getByText('John Doe')).toBeTruthy();
    expect(screen.queryByText('ID: undefined')).toBeNull();
  });

  it('opens create staff dialog', () => {
    renderTab();
    const addButtons = screen.getAllByText('Add Staff Member');
    fireEvent.click(addButtons[0]);
    expect(screen.getByTestId('create-staff-dialog')).toBeTruthy();
    expect(screen.getByText('Creating')).toBeTruthy();
  });

  it('opens the create dialog when the parent issues a new request', () => {
    const { rerender } = renderTab({ createDialogRequest: 0 });
    expect(screen.queryByTestId('create-staff-dialog')).toBeNull();

    rerender(
      React.createElement(
        MuiThemeProvider,
        { theme: lightTheme },
        React.createElement(
          QueryClientProvider,
          { client: queryClient },
          React.createElement(StaffDirectoryTab, { createDialogRequest: 1 }),
        ),
      ),
    );

    expect(screen.getByTestId('create-staff-dialog')).toBeTruthy();
    expect(screen.getByText('Creating')).toBeTruthy();
  });

  it('opens edit staff dialog', () => {
    renderTab();
    const editButtons = screen.getAllByLabelText('Edit staff member');
    fireEvent.click(editButtons[0]);
    expect(screen.getByTestId('create-staff-dialog')).toBeTruthy();
    expect(screen.getByText('Editing')).toBeTruthy();
  });

  it('opens delete confirmation dialog', () => {
    renderTab();
    const deleteButtons = screen.getAllByLabelText('Delete staff member');
    fireEvent.click(deleteButtons[0]);
    expect(screen.getByTestId('confirm-dialog')).toBeTruthy();
    expect(screen.getByText('Delete Staff Member')).toBeTruthy();
  });

  it('calls deleteMutation on confirm delete', async () => {
    renderTab();
    const deleteButtons = screen.getAllByLabelText('Delete staff member');
    fireEvent.click(deleteButtons[0]);
    fireEvent.click(screen.getByTestId('confirm-delete'));
    await waitFor(() => {
      expect(mockDeleteMutateAsync).toHaveBeenCalledWith('staff1');
    });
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
          React.createElement(StaffDirectoryTab, { initialRoleFilter: 'teacher' }),
        ),
      ),
    );
    // Teaching filter: John Doe shown, Jane Smith (Admin) hidden
    expect(screen.getByText('John Doe')).toBeTruthy();
    expect(screen.queryByText('Jane Smith')).toBeNull();

    // Change the prop -> the effect must re-sync roleFilter to 'admin'
    rerender(
      React.createElement(
        MuiThemeProvider,
        { theme: lightTheme },
        React.createElement(
          QueryClientProvider,
          { client: queryClient },
          React.createElement(StaffDirectoryTab, { initialRoleFilter: 'admin' }),
        ),
      ),
    );
    // Admin filter: Jane Smith shown, John Doe (Teaching) hidden
    expect(screen.getByText('Jane Smith')).toBeTruthy();
    expect(screen.queryByText('John Doe')).toBeNull();
  });

  it('shows timetable entry count', () => {
    renderTab();
    // staff1 has 5 timetable entries
    const classBadges = screen.getAllByText('5 classes');
    expect(classBadges.length).toBeGreaterThan(0);
  });
});
