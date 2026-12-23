import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, user: { id: 'u1' } }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const hod = vi.hoisted(() => ({
  department: undefined as { id: string; name: string; description?: string } | undefined,
  isLoading: false,
  error: null as Error | null,
  fetchDepartmentCourses: vi.fn(),
  fetchDepartmentStaff: vi.fn(),
}));

vi.mock('@/hooks/useHODDepartment', () => ({
  useHODDepartment: () => ({ data: hod.department, isLoading: hod.isLoading, error: hod.error, refetch: vi.fn() }),
}));
vi.mock('@/lib/api/hod', () => ({
  fetchDepartmentCourses: hod.fetchDepartmentCourses,
  fetchDepartmentStaff: hod.fetchDepartmentStaff,
}));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ error }: { error: Error }) => <div data-testid="errorstate">{error.message}</div>,
}));

import DepartmentCourses from '@/pages/hod/DepartmentCourses';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

beforeEach(() => {
  hod.department = { id: 'dept-sci', name: 'Sciences', description: 'Physics, Chemistry, Biology' };
  hod.isLoading = false;
  hod.error = null;
  hod.fetchDepartmentCourses.mockReset().mockResolvedValue([]);
  hod.fetchDepartmentStaff.mockReset().mockResolvedValue([]);
});

describe('DepartmentCourses', () => {
  it('shows only skeletons while the department loads and requests no courses', () => {
    hod.isLoading = true;
    hod.department = undefined;
    wrap(<DepartmentCourses />);
    expect(screen.queryByText('Department Courses & Staff')).toBeNull();
    expect(hod.fetchDepartmentCourses).not.toHaveBeenCalled();
  });

  it('shows the department read failure instead of claiming no department is assigned', () => {
    hod.department = undefined;
    hod.error = new Error('department read failed');
    wrap(<DepartmentCourses />);
    expect(screen.getByTestId('errorstate')).toHaveTextContent('department read failed');
    expect(screen.queryByText(/No department assigned/)).toBeNull();
  });

  it('tells an unassigned HOD that no department is assigned and requests no courses', () => {
    hod.department = undefined;
    wrap(<DepartmentCourses />);
    expect(screen.getByText(/No department assigned/)).toBeInTheDocument();
    expect(hod.fetchDepartmentCourses).not.toHaveBeenCalled();
    expect(hod.fetchDepartmentStaff).not.toHaveBeenCalled();
  });

  it('requests courses and staff for the assigned department and shows the empty states', async () => {
    wrap(<DepartmentCourses />);
    expect(await screen.findByText('No courses found for this department.')).toBeInTheDocument();
    expect(await screen.findByText('No staff members are assigned to this department yet.')).toBeInTheDocument();
    expect(hod.fetchDepartmentCourses).toHaveBeenCalledWith('dept-sci');
    expect(hod.fetchDepartmentStaff).toHaveBeenCalledWith('dept-sci');
    expect(screen.getByText('All courses in Sciences')).toBeInTheDocument();
  });

  it('lists courses with status and staff with names, and a course read failure replaces the page body', async () => {
    hod.fetchDepartmentCourses.mockResolvedValue([
      { id: 'c1', code: 'PHY101', name: 'Physics I', category: 'core', is_active: true },
      { id: 'c2', code: null, name: 'Astronomy', category: null, is_active: false },
    ]);
    hod.fetchDepartmentStaff.mockResolvedValue([
      { id: 's1', designation: 'Senior Teacher', employment_status: 'active', profiles: { full_name: 'Grace Wanjiru', email: 'grace@school.ke' } },
    ]);
    const { unmount } = wrap(<DepartmentCourses />);
    expect(await screen.findByText('Physics I')).toBeInTheDocument();
    expect(screen.getByText('PHY101')).toBeInTheDocument();
    expect(screen.getByText('inactive')).toBeInTheDocument();
    expect(await screen.findByText('Grace Wanjiru')).toBeInTheDocument();
    expect(screen.getByText('grace@school.ke')).toBeInTheDocument();
    unmount();

    hod.fetchDepartmentCourses.mockRejectedValue(new Error('courses offline'));
    wrap(<DepartmentCourses />);
    expect(await screen.findByTestId('errorstate')).toHaveTextContent('courses offline');
    expect(screen.queryByText('No courses found for this department.')).toBeNull();
  });
});
