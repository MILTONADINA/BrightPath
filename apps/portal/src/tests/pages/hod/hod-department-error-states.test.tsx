/**
 * R120-7 — INV-TRUTH-001 (an error MUST NOT be rendered as data) and
 * INV-VERIFY-013 (fix the clause, not the instance).
 *
 * `staffApi.fetchUserHODDepartment` stopped swallowing failures into `null`, so
 * `useHODDepartment()` now REJECTS on a 5xx / 403 / expired session. Only
 * HODDashboardNew grew an error branch; DepartmentCourses, DepartmentGrades and
 * DepartmentStaff kept falling into their "No department assigned" copy, telling
 * an assigned head of department — in the same session in which the dashboard
 * showed an ErrorState — to go ask an administrator for an assignment they hold.
 *
 * These tests pin the whole class: every routed page that reads
 * useHODDepartment() must render a distinct, retryable error state.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  refetchDepartment: vi.fn(),
  deptError: true,
  fetchDepartmentStaff: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test HOD' },
    user: { id: 'u1' },
    roles: [{ role: 'hod' }],
    hasRole: () => true,
    isLoading: false,
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/lib/api/hod', () => ({
  fetchDepartmentCourses: vi.fn().mockResolvedValue([]),
  fetchDepartmentStaff: mocks.fetchDepartmentStaff,
  fetchDepartmentPendingGrades: vi.fn().mockResolvedValue([]),
  fetchHodCapabilities: vi.fn().mockResolvedValue({ verifyGrades: true, departmentIds: ['dept1'] }),
  verifyGrades: vi.fn().mockResolvedValue(0),
}));

// The outage: the department query settled in error, so `data` is undefined and
// `isLoading` is false — byte-identical, to a page that reads only those two, to
// a genuine 200 + null ("you have no department").
vi.mock('@/hooks/useHODDepartment', () => ({
  useHODDepartment: () => ({
    data: mocks.deptError ? undefined : { id: 'dept1', name: 'Mathematics' },
    isLoading: false,
    error: mocks.deptError ? new Error('Request failed with status code 503') : null,
    refetch: mocks.refetchDepartment,
  }),
}));

import DepartmentCourses from '@/pages/hod/DepartmentCourses';
import DepartmentGrades from '@/pages/hod/DepartmentGrades';
import DepartmentStaff from '@/pages/hod/DepartmentStaff';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
};

const PAGES: Array<[string, React.ComponentType]> = [
  ['DepartmentCourses', DepartmentCourses],
  ['DepartmentGrades', DepartmentGrades],
  ['DepartmentStaff', DepartmentStaff],
];

describe('HOD pages: a failed department lookup is not "no department assigned" (R120-7)', () => {
  beforeEach(() => {
    mocks.deptError = true;
    mocks.refetchDepartment.mockClear();
    mocks.fetchDepartmentStaff.mockReset();
    mocks.fetchDepartmentStaff.mockResolvedValue([]);
  });

  it.each(PAGES)('%s renders a retryable error state, not the empty-state copy', (_name, Page) => {
    wrap(<Page />);

    // The false statement must be gone...
    expect(screen.queryByText(/No department assigned/i)).toBeNull();
    expect(screen.queryByText(/contact the administrator/i)).toBeNull();

    // ...and replaced by an error state that offers a real retry.
    const retry = screen.getByRole('button', { name: /retry/i });
    expect(retry).toBeTruthy();

    fireEvent.click(retry);
    expect(mocks.refetchDepartment).toHaveBeenCalled();
  });

  // Same clause, swept across the sibling query on the same page: a failed staff
  // read is not an unstaffed department.
  it('DepartmentCourses does not print "No staff members are assigned" for a failed staff read', async () => {
    mocks.deptError = false;
    mocks.fetchDepartmentStaff.mockRejectedValue(new Error('Request failed with status code 503'));

    wrap(<DepartmentCourses />);

    await waitFor(() => expect(screen.getByRole('button', { name: /retry/i })).toBeTruthy());
    expect(screen.queryByText(/No staff members are assigned/i)).toBeNull();
  });
});
