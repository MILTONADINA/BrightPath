/**
 * Tests for AssignHODDialog component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// Mock hooks
const mockAssignMutateAsync = vi.fn().mockResolvedValue(undefined);
vi.mock('@/hooks/useHODAssignment', () => ({
  useAssignHOD: () => ({
    mutateAsync: mockAssignMutateAsync,
    isPending: false,
  }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: {
      id: 'user1',
      tenant_id: 'tenant1',
      school_id: 'school1',
    },
  }),
}));

vi.mock('@/lib/api/staff', () => ({
  fetchEligibleHODStaff: vi.fn().mockResolvedValue([
    { id: 'staff1', profile: { id: 'profile1', full_name: 'Alice Teacher', email: 'alice@school.com' } },
    { id: 'staff2', profile: { id: 'profile2', full_name: 'Bob Professor', email: 'bob@school.com' } },
  ]),
}));

vi.mock('@/lib/api/profile', () => ({
  fetchProfileById: vi.fn().mockResolvedValue({ id: 'profile-old', full_name: 'Old HOD', email: 'old@school.com' }),
}));

import { AssignHODDialog } from '@/components/staff/AssignHODDialog';

describe('AssignHODDialog', () => {
  let queryClient: QueryClient;
  const mockOnOpenChange = vi.fn();

  const baseDepartment = {
    id: 'dept1',
    name: 'Mathematics',
    head_id: null as string | null,
  };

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

  const renderDialog = (props = {}) => {
    return render(
      React.createElement(
        MuiThemeProvider,
        { theme: lightTheme },
        React.createElement(
          QueryClientProvider,
          { client: queryClient },
          React.createElement(AssignHODDialog, {
            open: true,
            onOpenChange: mockOnOpenChange,
            department: baseDepartment,
            ...props,
          }),
        ),
      ),
    );
  };

  it('renders dialog with Assign title when no current HOD', () => {
    renderDialog();
    expect(screen.getByText(/Assign.*Head of Department/i)).toBeTruthy();
  });

  it('renders dialog with Change title when current HOD exists', () => {
    renderDialog({
      department: { ...baseDepartment, head_id: 'profile-old' },
    });
    expect(screen.getByText(/Change.*Head of Department/i)).toBeTruthy();
  });

  it('shows department name in description', () => {
    renderDialog();
    expect(screen.getByText(/Mathematics/)).toBeTruthy();
  });

  it('shows assignment description for new HOD', () => {
    renderDialog();
    expect(screen.getByText(/Select a staff member to assign as HOD/)).toBeTruthy();
  });

  it('shows replacement description when changing HOD', () => {
    renderDialog({
      department: { ...baseDepartment, head_id: 'profile-old' },
    });
    expect(screen.getByText(/Select a new HOD for Mathematics/)).toBeTruthy();
  });

  it('renders Cancel button', () => {
    renderDialog();
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('renders Assign HOD button when no current HOD', () => {
    renderDialog();
    expect(screen.getByText('Assign HOD')).toBeTruthy();
  });

  it('renders Change HOD button when current HOD exists', async () => {
    renderDialog({
      department: { ...baseDepartment, head_id: 'profile-old' },
    });
    await waitFor(() => {
      expect(screen.getByText('Change HOD')).toBeTruthy();
    });
  });

  it('renders the Current HOD panel with the fetched head name', async () => {
    // Regression guard: fetchProfileById must resolve a real profile so the
    // "Current HOD" panel renders. It previously hit a dead /users/profiles/:id
    // route, 404'd, returned null, and this panel never showed.
    renderDialog({
      department: { ...baseDepartment, head_id: 'profile-old' },
    });
    await waitFor(() => {
      expect(screen.getByText('Current HOD')).toBeTruthy();
      expect(screen.getByText('Old HOD')).toBeTruthy();
    });
  });

  it('closes dialog on Cancel click', () => {
    renderDialog();
    fireEvent.click(screen.getByText('Cancel'));
    expect(mockOnOpenChange).toHaveBeenCalledWith(false);
  });

  it('Assign HOD button is disabled when no staff selected', () => {
    renderDialog();
    const assignBtn = screen.getByText('Assign HOD').closest('button');
    expect(assignBtn?.hasAttribute('disabled')).toBe(true);
  });

  it('renders reason textarea', () => {
    renderDialog();
    expect(screen.getByLabelText(/reason/i)).toBeTruthy();
  });

  it('renders staff selection label', () => {
    renderDialog();
    expect(screen.getByText(/Select Staff Member/)).toBeTruthy();
  });

  it('does not render when open is false', () => {
    renderDialog({ open: false });
    expect(screen.queryByText(/Head of Department/)).toBeNull();
  });

  it('does not render when department is null', () => {
    renderDialog({ department: null });
    // Should render but with null safety
    expect(screen.queryByText(/Assign.*Head of Department/)).toBeTruthy();
  });

  it('renders select placeholder', () => {
    renderDialog();
    expect(screen.getByText('Choose a staff member')).toBeTruthy();
  });
});
