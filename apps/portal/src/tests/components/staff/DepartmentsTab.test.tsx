/**
 * Tests for DepartmentsTab component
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

// Mock hooks
const departmentHook = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useDepartments', () => ({
  useDepartments: departmentHook,
  useDepartmentPage: (...args: unknown[]) => {
    const result = departmentHook(...args);
    if (!Array.isArray(result?.data)) return result;
    const rows = result.data;
    const withHeads = rows.filter((row: { head_id?: string | null }) => row.head_id).length;
    return {
      ...result,
      data: {
        data: rows,
        meta: { total: rows.length, page: 1, limit: 25, hasMore: false },
        summary: { total: rows.length, withHeads, vacant: rows.length - withHeads },
      },
    };
  },
}));

const staffFx = vi.hoisted(() => ({
  fetchDepartmentStatsBulk: vi.fn(),
  fetchOrphanedHODsCount: vi.fn(),
  deleteDepartment: vi.fn(),
}));

vi.mock('@/lib/api/staff', () => staffFx);

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry: () => void }) => (
    <div data-testid="departments-error">
      <span>{title}</span>
      <button onClick={retry}>Retry department reads</button>
    </div>
  ),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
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

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

// Mock child components
vi.mock('@/components/staff/DepartmentPresetsWizard', () => ({
  DepartmentPresetsWizard: ({ open }: { open: boolean }) =>
    open ? React.createElement('div', { 'data-testid': 'presets-wizard' }, 'Presets Wizard') : null,
}));

vi.mock('@/components/staff/DepartmentDialog', () => ({
  CreateDepartmentDialog: ({ open }: { open: boolean }) =>
    open ? React.createElement('div', { 'data-testid': 'create-dialog' }, 'Create Dialog') : null,
}));

vi.mock('@/components/staff/AssignHODDialog', () => ({
  AssignHODDialog: ({ open }: { open: boolean }) =>
    open ? React.createElement('div', { 'data-testid': 'assign-hod-dialog' }, 'Assign HOD') : null,
}));

import { DepartmentsTab } from '@/components/staff/DepartmentsTab';
import { useDepartments } from '@/hooks/useDepartments';

describe('DepartmentsTab', () => {
  let queryClient: QueryClient;

  const mockDepartments = [
    {
      id: 'd1',
      name: 'Mathematics',
      code: 'MATH',
      head_id: 'h1',
      school_id: 's1',
      tenant_id: 't1',
    },
    { id: 'd2', name: 'Science', code: 'SCI', head_id: null, school_id: 's1', tenant_id: 't1' },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    staffFx.fetchDepartmentStatsBulk.mockResolvedValue({
      d1: { staffCount: 5, coursesCount: 3 },
      d2: { staffCount: 2, coursesCount: 1 },
    });
    staffFx.fetchOrphanedHODsCount.mockResolvedValue(0);
    staffFx.deleteDepartment.mockResolvedValue(undefined);
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const renderTab = () => {
    return render(
      React.createElement(
        MuiThemeProvider,
        { theme: lightTheme },
        React.createElement(
          QueryClientProvider,
          { client: queryClient },
          React.createElement(DepartmentsTab)
        )
      )
    );
  };

  it('should show loading state', () => {
    vi.mocked(useDepartments).mockReturnValue({
      data: undefined,
      isLoading: true,
    } as any);
    renderTab();
    expect(screen.getByText('Loading departments...')).toBeInTheDocument();
  });

  it('should show empty state with Add from Presets button', () => {
    vi.mocked(useDepartments).mockReturnValue({
      data: [],
      isLoading: false,
    } as any);
    renderTab();
    expect(screen.getByText(/No departments found/)).toBeInTheDocument();
    expect(screen.getByText('Add from Presets')).toBeInTheDocument();
  });

  it('should render department table when departments exist', () => {
    vi.mocked(useDepartments).mockReturnValue({
      data: mockDepartments,
      isLoading: false,
    } as any);
    renderTab();
    expect(screen.getByText('Mathematics')).toBeInTheDocument();
    expect(screen.getByText('Science')).toBeInTheDocument();
  });

  it('renders authoritative per-department course counts instead of a local zero', async () => {
    vi.mocked(useDepartments).mockReturnValue({
      data: mockDepartments,
      isLoading: false,
    } as any);
    renderTab();

    await waitFor(() => {
      const mathRow = screen.getByText('Mathematics').closest('tr');
      const scienceRow = screen.getByText('Science').closest('tr');
      expect(mathRow).toHaveTextContent('5');
      expect(mathRow).toHaveTextContent('3');
      expect(scienceRow).toHaveTextContent('2');
      expect(scienceRow).toHaveTextContent('1');
    });
  });

  it('should show department codes as badges', () => {
    vi.mocked(useDepartments).mockReturnValue({
      data: mockDepartments,
      isLoading: false,
    } as any);
    renderTab();
    expect(screen.getByText('MATH')).toBeInTheDocument();
    expect(screen.getByText('SCI')).toBeInTheDocument();
  });

  it('should show Assigned for departments with head_id', () => {
    vi.mocked(useDepartments).mockReturnValue({
      data: mockDepartments,
      isLoading: false,
    } as any);
    renderTab();
    expect(screen.getByText('Assigned')).toBeInTheDocument();
  });

  it('should show Not assigned for departments without head_id', () => {
    vi.mocked(useDepartments).mockReturnValue({
      data: mockDepartments,
      isLoading: false,
    } as any);
    renderTab();
    expect(screen.getByText('Not assigned')).toBeInTheDocument();
  });

  it('should render New Department button', () => {
    vi.mocked(useDepartments).mockReturnValue({
      data: mockDepartments,
      isLoading: false,
    } as any);
    renderTab();
    expect(screen.getByText('New Department')).toBeInTheDocument();
  });

  it('should open create dialog when New Department is clicked', () => {
    vi.mocked(useDepartments).mockReturnValue({
      data: mockDepartments,
      isLoading: false,
    } as any);
    renderTab();
    fireEvent.click(screen.getByText('New Department'));
    expect(screen.getByTestId('create-dialog')).toBeInTheDocument();
  });

  it('should show table headers', () => {
    vi.mocked(useDepartments).mockReturnValue({
      data: mockDepartments,
      isLoading: false,
    } as any);
    renderTab();
    expect(screen.getByText('Name')).toBeInTheDocument();
    expect(screen.getByText('Code')).toBeInTheDocument();
    expect(screen.getByText('Type')).toBeInTheDocument();
    expect(screen.getByText('HOD')).toBeInTheDocument();
    expect(screen.getByText('Staff')).toBeInTheDocument();
    expect(screen.getByText('Courses')).toBeInTheDocument();
  });

  it('does not invent an Academic department type when the contract has no type field', () => {
    vi.mocked(useDepartments).mockReturnValue({ data: mockDepartments, isLoading: false } as any);
    renderTab();
    expect(screen.queryByText('Academic')).toBeNull();
    expect(screen.getAllByText('-').length).toBeGreaterThanOrEqual(2);
  });

  it('should have edit buttons with aria-labels', () => {
    vi.mocked(useDepartments).mockReturnValue({
      data: mockDepartments,
      isLoading: false,
    } as any);
    renderTab();
    expect(screen.getByLabelText('Edit Mathematics department')).toBeInTheDocument();
    expect(screen.getByLabelText('Edit Science department')).toBeInTheDocument();
  });

  it('should have delete buttons with aria-labels', () => {
    vi.mocked(useDepartments).mockReturnValue({
      data: mockDepartments,
      isLoading: false,
    } as any);
    renderTab();
    expect(screen.getByLabelText('Delete Mathematics department')).toBeInTheDocument();
    expect(screen.getByLabelText('Delete Science department')).toBeInTheDocument();
  });

  it('should show delete confirmation when delete button is clicked', () => {
    vi.mocked(useDepartments).mockReturnValue({
      data: mockDepartments,
      isLoading: false,
    } as any);
    renderTab();
    fireEvent.click(screen.getByLabelText('Delete Mathematics department'));
    expect(screen.getByText('Delete Department?')).toBeInTheDocument();
    expect(screen.getAllByText(/Mathematics/).length).toBeGreaterThanOrEqual(2);
  });

  it('should render heading and description', () => {
    vi.mocked(useDepartments).mockReturnValue({
      data: mockDepartments,
      isLoading: false,
    } as any);
    renderTab();
    expect(screen.getByText('Departments')).toBeInTheDocument();
    expect(screen.getByText('Manage academic and administrative departments')).toBeInTheDocument();
  });

  it('requests the next server page so departments after row 100 remain manageable', () => {
    vi.mocked(useDepartments).mockReturnValue({
      data: {
        data: mockDepartments,
        meta: { total: 101, page: 1, limit: 25, hasMore: true },
        summary: { total: 101, withHeads: 50, vacant: 51 },
      },
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as any);
    renderTab();

    fireEvent.click(screen.getByRole('button', { name: 'Go to page 2' }));

    expect(departmentHook).toHaveBeenLastCalledWith(2);
  });

  it('INV-TRUTH-001: renders the primary department failure before the empty state', () => {
    const refetch = vi.fn();
    vi.mocked(useDepartments).mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('departments down'),
      refetch,
    } as any);
    renderTab();

    expect(screen.getByTestId('departments-error')).toHaveTextContent('Failed to load departments');
    expect(screen.queryByText(/No departments found/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Retry department reads'));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['department stats', staffFx.fetchDepartmentStatsBulk],
    ['orphaned-HOD count', staffFx.fetchOrphanedHODsCount],
  ])(
    'INV-TRUTH-001: renders a %s rejection before zero-count data',
    async (_label, failingRead) => {
      vi.mocked(useDepartments).mockReturnValue({
        data: mockDepartments,
        isLoading: false,
        error: null,
        refetch: vi.fn(),
      } as any);
      failingRead.mockRejectedValueOnce(new Error('department read down'));
      renderTab();

      expect(await screen.findByTestId('departments-error')).toHaveTextContent(
        'Failed to load departments'
      );
      expect(screen.queryByText('Mathematics')).not.toBeInTheDocument();
    }
  );
});
