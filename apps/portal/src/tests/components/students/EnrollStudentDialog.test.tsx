import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    roles: [],
    hasRole: () => false,
    isLoading: false,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useEnrollments', () => ({
  useCreateEnrollment: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Pacific/Kiritimati' }, isLoading: false }),
}));

const academicYearsState: {
  data: any[];
  isLoading: boolean;
  error: Error | null;
  refetch: ReturnType<typeof vi.fn>;
} = {
  data: [],
  isLoading: false,
  error: null,
  refetch: vi.fn(),
};
const classSectionsState: {
  data: any[];
  isLoading: boolean;
  error: Error | null;
  refetch: ReturnType<typeof vi.fn>;
} = {
  data: [],
  isLoading: false,
  error: null,
  refetch: vi.fn(),
};

vi.mock('@/hooks/useAcademicData', () => ({
  useAcademicYears: () => academicYearsState,
  useClassSections: () => classSectionsState,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} type={type} {...props}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => (open ? <div data-testid="dialog">{children}</div> : null),
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-value={value} data-testid="select">
      {children}
    </div>
  ),
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, type, ...props }: any) => (
    <input
      data-testid={`input-${id}`}
      id={id}
      value={value}
      onChange={onChange}
      type={type}
      {...props}
    />
  ),
}));

import { EnrollStudentDialog } from '@/components/students/EnrollStudentDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

const defaultProps = {
  open: true,
  onOpenChange: vi.fn(),
  studentId: 'student1',
  studentName: 'John Doe',
};

describe('EnrollStudentDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    academicYearsState.data = [
      { id: 'yr1', name: '2024/2025', is_current: true, start_date: '2024-01-01' },
    ];
    academicYearsState.isLoading = false;
    academicYearsState.error = null;
    academicYearsState.refetch.mockClear();
    classSectionsState.data = [
      { id: 'sec1', name: 'Form 1A', programs: { name: 'Primary' } },
      { id: 'sec2', name: 'Form 2B', programs: null },
    ];
    classSectionsState.isLoading = false;
    classSectionsState.error = null;
    classSectionsState.refetch.mockClear();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('defaults enrollment @db.Date from the tenant calendar day', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-21T10:30:00.000Z'));
    wrap(<EnrollStudentDialog {...defaultProps} />);
    expect((screen.getByTestId('input-enrollment_date') as HTMLInputElement).value).toBe(
      '2026-08-22'
    );
  });

  it('distinguishes a rejected prerequisite read from a fulfilled empty list', () => {
    academicYearsState.data = [];
    academicYearsState.error = new Error('offline');
    const failed = wrap(<EnrollStudentDialog {...defaultProps} />);
    expect(screen.getByText('Enrollment options unavailable')).toBeTruthy();
    expect(screen.queryByText(/No academic years found/)).toBeNull();
    failed.unmount();

    academicYearsState.error = null;
    wrap(<EnrollStudentDialog {...defaultProps} />);
    expect(screen.getByText(/No academic years found/)).toBeTruthy();
    expect(screen.queryByText('Enrollment options unavailable')).toBeNull();
  });

  const getSubmitButton = () =>
    screen
      .getAllByText('Enroll Student')
      .map((n) => n.closest('button'))
      .find((b) => b?.type === 'submit') as HTMLButtonElement;

  it('renders dialog when open=true', () => {
    wrap(<EnrollStudentDialog {...defaultProps} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('renders the Enroll Student title', () => {
    wrap(<EnrollStudentDialog {...defaultProps} />);
    expect(screen.getAllByText('Enroll Student').length).toBeGreaterThan(0);
  });

  it('shows the student name in description', () => {
    wrap(<EnrollStudentDialog {...defaultProps} />);
    expect(screen.getByText(/John Doe/)).toBeTruthy();
  });

  it('does not render when open=false', () => {
    wrap(<EnrollStudentDialog {...defaultProps} open={false} />);
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('renders class section label', () => {
    wrap(<EnrollStudentDialog {...defaultProps} />);
    expect(screen.getByText('Class Section *')).toBeTruthy();
  });

  it('renders academic year label', () => {
    wrap(<EnrollStudentDialog {...defaultProps} />);
    expect(screen.getByText('Academic Year')).toBeTruthy();
  });

  it('renders enrollment date label', () => {
    wrap(<EnrollStudentDialog {...defaultProps} />);
    expect(screen.getByText('Enrollment Date')).toBeTruthy();
  });

  it('renders class section options', () => {
    wrap(<EnrollStudentDialog {...defaultProps} />);
    expect(screen.getByText('Form 1A (Primary)')).toBeTruthy();
  });

  it('renders class section without program name', () => {
    wrap(<EnrollStudentDialog {...defaultProps} />);
    expect(screen.getByText('Form 2B')).toBeTruthy();
  });

  it('renders Cancel button', () => {
    wrap(<EnrollStudentDialog {...defaultProps} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('renders Enroll Student button', () => {
    wrap(<EnrollStudentDialog {...defaultProps} />);
    const buttons = screen.getAllByText('Enroll Student');
    expect(buttons.length).toBeGreaterThan(0);
  });

  it('renders enrollment date input', () => {
    wrap(<EnrollStudentDialog {...defaultProps} />);
    expect(screen.getByTestId('input-enrollment_date')).toBeTruthy();
  });

  it('shows the default-current-year hint when a year is flagged is_current', () => {
    wrap(<EnrollStudentDialog {...defaultProps} />);
    expect(screen.getByText('Defaults to current academic year')).toBeTruthy();
    // No required asterisk on the academic year label when a current year exists.
    expect(screen.queryByText(/Academic Year\s*\*/)).toBeNull();
  });

  it('marks Academic Year required and disables submit when no year is is_current', () => {
    academicYearsState.data = [
      { id: 'yr2', name: '2025/2026', is_current: false, start_date: '2025-01-01' },
    ];
    wrap(<EnrollStudentDialog {...defaultProps} />);
    // Required asterisk surfaces because there is no resolvable default year.
    expect(screen.getByText(/Academic Year\s*\*/)).toBeTruthy();
    expect(screen.getByText('No current academic year set — please select one')).toBeTruthy();
    // Submit stays blocked so we never POST academic_year_id:"" (backend 400).
    expect(getSubmitButton().disabled).toBe(true);
  });

  it('keeps submit disabled until a class section is chosen even with a current year', () => {
    wrap(<EnrollStudentDialog {...defaultProps} />);
    // academic_year_id resolves from the current year, but class_section_id is empty.
    expect(getSubmitButton().disabled).toBe(true);
  });
});
