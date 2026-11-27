import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const { mutateAsync, participationRows, participationState, studentState, yearState } = vi.hoisted(() => ({
  mutateAsync: vi.fn().mockResolvedValue({ id: 'p1' }),
  participationRows: { current: [] as Array<Record<string, unknown>> },
  participationState: { current: { isLoading: false, error: null as Error | null } },
  studentState: { current: { isLoading: false, error: null as Error | null } },
  yearState: { current: { isLoading: false, error: null as Error | null } },
}));
vi.mock('@/hooks/useActivities', () => ({
  useEnrollInActivity: () => ({ mutateAsync, isPending: false }),
  useCompleteActivityParticipation: () => ({ data: participationRows.current, refetch: vi.fn(), ...participationState.current }),
}));

vi.mock('@/hooks/useAcademicData', () => ({
  useAcademicYears: () => ({ data: [{ id: 'year-current', name: '2026', is_current: true }], refetch: vi.fn(), ...yearState.current }),
}));

vi.mock('@/hooks/useStudents', () => ({
  useStudents: () => ({
    data: [
      { id: 'st1', first_name: 'Alice', last_name: 'Johnson', admission_number: 'ADM001' },
      { id: 'st2', first_name: 'Bob', last_name: 'Smith', admission_number: 'ADM002' },
    ],
    refetch: vi.fn(),
    ...studentState.current,
  }),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialog-title" {...props}>{children}</div>,
  DialogDescription: ({ children }: any) => <div data-testid="dialog-desc">{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children }: any) => <label>{children}</label>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: any) => <textarea {...props} />,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ checked, onCheckedChange }: any) => (
    <input type="checkbox" checked={checked} onChange={() => onCheckedChange?.(!checked)} readOnly={!onCheckedChange} />
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: any) => <span data-variant={variant}>{children}</span>,
}));

import { EnrollStudentDialog } from '@/components/activities/EnrollStudentDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('EnrollStudentDialog', () => {
  beforeEach(() => {
    participationRows.current = [];
    participationState.current = { isLoading: false, error: null };
    studentState.current = { isLoading: false, error: null };
    yearState.current = { isLoading: false, error: null };
  });

  it('renders nothing when closed', () => {
    const { container } = wrap(
      <EnrollStudentDialog
        open={false}
        onOpenChange={vi.fn()}
        activityId="a1"
        activityName="Chess Club"
      />
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('shows Enroll Students title', () => {
    wrap(
      <EnrollStudentDialog
        open={true}
        onOpenChange={vi.fn()}
        activityId="a1"
        activityName="Chess Club"
      />
    );
    expect(screen.getByTestId('dialog-title')).toHaveTextContent('Enroll Students');
  });

  it('shows activity name in description', () => {
    wrap(
      <EnrollStudentDialog
        open={true}
        onOpenChange={vi.fn()}
        activityId="a1"
        activityName="Chess Club"
      />
    );
    expect(screen.getByTestId('dialog-desc')).toHaveTextContent('Chess Club');
  });

  it('shows student list', () => {
    wrap(
      <EnrollStudentDialog
        open={true}
        onOpenChange={vi.fn()}
        activityId="a1"
        activityName="Chess Club"
      />
    );
    expect(screen.getByText('Alice Johnson')).toBeInTheDocument();
    expect(screen.getByText('Bob Smith')).toBeInTheDocument();
  });

  it('excludes only an active participation in the current academic year', () => {
    participationRows.current = [{ student_id: 'st1', status: 'active', academic_year_id: 'year-current' }];
    wrap(<EnrollStudentDialog open onOpenChange={vi.fn()} activityId="a1" activityName="Chess Club" />);
    expect(screen.queryByText('Alice Johnson')).toBeNull();
    expect(screen.getByText('Bob Smith')).toBeInTheDocument();
  });

  it('keeps a current-year inactive participant selectable for reactivation', () => {
    participationRows.current = [{ student_id: 'st1', status: 'inactive', academic_year_id: 'year-current' }];
    wrap(<EnrollStudentDialog open onOpenChange={vi.fn()} activityId="a1" activityName="Chess Club" />);
    expect(screen.getByText('Alice Johnson')).toBeInTheDocument();
    expect(screen.getByText('Bob Smith')).toBeInTheDocument();
  });

  it('keeps a prior-year participant selectable for a new-year enrollment', () => {
    participationRows.current = [{ student_id: 'st1', status: 'active', academic_year_id: 'year-prior' }];
    wrap(<EnrollStudentDialog open onOpenChange={vi.fn()} activityId="a1" activityName="Chess Club" />);
    expect(screen.getByText('Alice Johnson')).toBeInTheDocument();
    expect(screen.getByText('Bob Smith')).toBeInTheDocument();
  });

  it('renders a failed eligibility read as an error rather than an eligible directory', () => {
    participationState.current = { isLoading: false, error: new Error('participation unavailable') };
    wrap(<EnrollStudentDialog open onOpenChange={vi.fn()} activityId="a1" activityName="Chess Club" />);
    expect(screen.getByText('Enrollment eligibility unavailable')).toBeInTheDocument();
    expect(screen.queryByText('Alice Johnson')).toBeNull();
  });

  it('does not claim every student is enrolled when the roster read fails', () => {
    studentState.current = { isLoading: false, error: new Error('roster unavailable') };
    wrap(<EnrollStudentDialog open onOpenChange={vi.fn()} activityId="a1" activityName="Chess Club" />);
    expect(screen.getByText('Enrollment eligibility unavailable')).toBeInTheDocument();
    expect(screen.queryByText('All students are already enrolled')).toBeNull();
    expect(screen.queryByText('Alice Johnson')).toBeNull();
  });

  it('shows search input', () => {
    wrap(
      <EnrollStudentDialog
        open={true}
        onOpenChange={vi.fn()}
        activityId="a1"
        activityName="Chess Club"
      />
    );
    expect(screen.getByPlaceholderText(/Search by name/)).toBeInTheDocument();
  });

  it('shows Select Students label', () => {
    wrap(
      <EnrollStudentDialog
        open={true}
        onOpenChange={vi.fn()}
        activityId="a1"
        activityName="Chess Club"
      />
    );
    expect(screen.getByText('Select Students')).toBeInTheDocument();
  });

  it('shows Cancel button', () => {
    wrap(
      <EnrollStudentDialog
        open={true}
        onOpenChange={vi.fn()}
        activityId="a1"
        activityName="Chess Club"
      />
    );
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });

  it('shows Enroll button', () => {
    wrap(
      <EnrollStudentDialog
        open={true}
        onOpenChange={vi.fn()}
        activityId="a1"
        activityName="Chess Club"
      />
    );
    expect(screen.getAllByText(/Enroll/).length).toBeGreaterThanOrEqual(1);
  });

  it('shows role selection', () => {
    wrap(
      <EnrollStudentDialog
        open={true}
        onOpenChange={vi.fn()}
        activityId="a1"
        activityName="Chess Club"
      />
    );
    expect(screen.getByText('Role (Optional)')).toBeInTheDocument();
  });

  it('does not render a notes field (backend does not persist enrollment notes)', () => {
    wrap(
      <EnrollStudentDialog
        open={true}
        onOpenChange={vi.fn()}
        activityId="a1"
        activityName="Chess Club"
      />
    );
    expect(screen.queryByText('Notes (Optional)')).not.toBeInTheDocument();
  });

  it('enrolls selected students with camelCase keys matching the mutation contract', async () => {
    mutateAsync.mockClear();
    wrap(
      <EnrollStudentDialog
        open={true}
        onOpenChange={vi.fn()}
        activityId="a1"
        activityName="Chess Club"
      />
    );

    // Select the first student
    fireEvent.click(screen.getByText('Alice Johnson'));

    // Click the footer Enroll action button (its accessible name includes the count)
    const enrollBtn = screen.getByRole('button', { name: /Enroll \(1\)/ });
    fireEvent.click(enrollBtn);

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    expect(mutateAsync).toHaveBeenCalledWith({
      activityId: 'a1',
      studentId: 'st1',
      role: undefined,
    });
  });

  it('shows Select All button when students exist', () => {
    wrap(
      <EnrollStudentDialog
        open={true}
        onOpenChange={vi.fn()}
        activityId="a1"
        activityName="Chess Club"
      />
    );
    expect(screen.getByText('Select All')).toBeInTheDocument();
  });

  it('renders admission numbers', () => {
    wrap(
      <EnrollStudentDialog
        open={true}
        onOpenChange={vi.fn()}
        activityId="a1"
        activityName="Chess Club"
      />
    );
    expect(screen.getByText('ADM001')).toBeInTheDocument();
  });
});
