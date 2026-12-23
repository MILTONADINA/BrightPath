import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

// REAL backend row shape: GET /staff/:id/assignments returns subject_assignments
// rows with nested `subjects` + `classes` relations (Prisma include) — there is
// NO flat subject_name/class_name/periods_per_week/room. The fabricated flat
// fixture is exactly why the field-drift bug shipped green.
const mockAssignments = [
  { id: 'a1', subjects: { name: 'Mathematics' }, classes: { name: 'Grade 5A', room_number: 'R-101' } },
  { id: 'a2', subjects: { name: 'English' }, classes: { name: 'Grade 6B', room_number: null } },
];
const assignmentRead = vi.hoisted(() => ({ error: null as Error | null, refetch: vi.fn(), staffIds: [] as string[] }));

vi.mock('@/hooks/queries/useStaff', () => ({
  useStaffAssignments: (staffId: string) => {
    assignmentRead.staffIds.push(staffId);
    return { data: staffId ? mockAssignments : [], isLoading: false, error: assignmentRead.error, refetch: assignmentRead.refetch };
  }
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title }: any) => <div data-testid="assignments-error">{title}</div>,
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

import StaffAssignmentsPage from '@/pages/hr/StaffAssignmentsPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

beforeEach(() => {
  assignmentRead.error = null;
  assignmentRead.refetch.mockReset();
  assignmentRead.staffIds = [];
});

describe('StaffAssignmentsPage', () => {
  it('before a staff id is entered shows the Enter Staff ID prompt and no assignment rows', () => {
    const { getByText, getByPlaceholderText, queryByText } = wrap(<StaffAssignmentsPage />);
    expect(getByText('Enter Staff ID')).toBeTruthy();
    expect(getByPlaceholderText('Enter staff ID to view assignments...')).toBeTruthy();
    expect(queryByText('Mathematics')).toBeNull();
    expect(queryByText('No assignments found')).toBeNull();
    expect(assignmentRead.staffIds).toEqual(expect.arrayContaining(['']));
    expect(assignmentRead.staffIds.every((id) => id === '')).toBe(true);
  });

  it('typing a staff id reads that staff member\'s assignments and removes the prompt', () => {
    const { getByTestId, queryByText } = wrap(<StaffAssignmentsPage />);
    fireEvent.change(getByTestId('input'), { target: { value: 'staff-9' } });
    expect(assignmentRead.staffIds[assignmentRead.staffIds.length - 1]).toBe('staff-9');
    expect(queryByText('Enter Staff ID')).toBeNull();
  });

  // Regression: resolves nested subjects.name / classes.name / classes.room_number
  // from the real subject_assignments row shape — not the dead flat fields.
  it('renders subject + class + room from the nested backend row shape', () => {
    const { getByTestId, getByText, queryByText } = wrap(<StaffAssignmentsPage />);

    fireEvent.change(getByTestId('input'), { target: { value: 'staff-1' } });

    // Nested relation values are resolved and rendered.
    expect(getByText('Mathematics')).toBeTruthy();
    expect(getByText('Grade 5A')).toBeTruthy();
    expect(getByText('R-101')).toBeTruthy();
    expect(getByText('English')).toBeTruthy();
    expect(getByText('Grade 6B')).toBeTruthy();

    // Dead columns (periods_per_week, raw academic_year, year header) are gone.
    expect(queryByText('Periods/Week')).toBeNull();
    expect(queryByText('Year')).toBeNull();

    // Missing room_number falls back to the em-dash, never blank/undefined.
    expect(getByText('—')).toBeTruthy();
  });

  it('renders an error instead of zero assignments when the selected staff read fails', () => {
    assignmentRead.error = new Error('offline');
    const { getByTestId, queryByText } = wrap(<StaffAssignmentsPage />);
    fireEvent.change(getByTestId('input'), { target: { value: 'staff-1' } });
    expect(getByTestId('assignments-error')).toHaveTextContent('Failed to load staff assignments');
    expect(queryByText('No assignments found')).toBeNull();
    expect(queryByText('Total Subjects')).toBeNull();
  });
});
