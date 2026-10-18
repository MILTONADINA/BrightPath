import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 'school-1' },
    roles: [],
    hasRole: () => false,
    isLoading: false,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

const academicFx = vi.hoisted(() => ({
  sections: {
    data: [{ id: 'cs-1', name: 'Form 1A' }],
    isLoading: false,
    error: null as Error | null,
    refetch: vi.fn(),
  },
  years: {
    data: [{ id: 'ay-1', name: '2025', is_current: true }],
    isLoading: false,
    error: null as Error | null,
    refetch: vi.fn(),
  },
}));
vi.mock('@/hooks/useAcademicData', () => ({
  useClassSections: () => academicFx.sections,
  useAcademicYears: () => academicFx.years,
}));

vi.mock('@/hooks/useQuotaCheck', () => ({
  useQuotaCheck: () => ({
    checkQuota: vi.fn().mockResolvedValue({ allowed: true }),
    isChecking: false,
  }),
  QUOTA_KEYS: { MAX_STUDENTS: 'max_students' },
}));

vi.mock('@/hooks/useStudents', () => ({
  useCreateStudent: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Pacific/Kiritimati' }, isLoading: false }),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => (open ? <div data-testid="dialog">{children}</div> : null),
  DialogContent: ({ children, ...props }: any) => (
    <div data-testid="dialog-content" {...props}>
      {children}
    </div>
  ),
  DialogHeader: ({ children, ...props }: any) => (
    <div data-testid="dialog-header" {...props}>
      {children}
    </div>
  ),
  DialogTitle: ({ children, ...props }: any) => (
    <div data-testid="dialog-title" {...props}>
      {children}
    </div>
  ),
  DialogDescription: ({ children, ...props }: any) => (
    <div data-testid="dialog-description" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/form', () => ({
  Form: ({ children }: any) => <div data-testid="form">{children}</div>,
  FormControl: ({ children }: any) => <div>{children}</div>,
  FormDescription: ({ children }: any) => <div>{children}</div>,
  FormField: ({ render, name, control }: any) =>
    render({
      field: {
        value: control?._formValues?.[name] ?? '',
        onChange: vi.fn(),
        name,
      },
    }),
  FormItem: ({ children }: any) => <div>{children}</div>,
  FormLabel: ({ children }: any) => <label>{children}</label>,
  FormMessage: () => null,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, placeholder, type, ...props }: any) => (
    <input
      data-testid={`input-${id || placeholder || type || 'field'}`}
      id={id}
      placeholder={placeholder}
      type={type}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, type, disabled, onClick, variant, ...props }: any) => (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      data-testid="button"
      data-variant={variant}
      {...props}
    >
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange, defaultValue }: any) => (
    <div data-testid="select">{children}</div>
  ),
  SelectTrigger: ({ children, ...props }: any) => (
    <div data-testid="select-trigger" {...props}>
      {children}
    </div>
  ),
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
  SelectContent: ({ children }: any) => <div data-testid="select-content">{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ placeholder, ...props }: any) => (
    <textarea data-testid="textarea" placeholder={placeholder} {...props} />
  ),
}));

vi.mock('@hookform/resolvers/zod', () => ({
  zodResolver: () => async () => ({ values: {}, errors: {} }),
}));

import { AddStudentDialog } from '@/components/students/AddStudentDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('AddStudentDialog', () => {
  afterEach(() => {
    academicFx.sections.data = [{ id: 'cs-1', name: 'Form 1A' }];
    academicFx.sections.isLoading = false;
    academicFx.sections.error = null;
    academicFx.years.data = [{ id: 'ay-1', name: '2025', is_current: true }];
    academicFx.years.isLoading = false;
    academicFx.years.error = null;
  });

  afterEach(() => vi.useRealTimers());

  it('defaults admission @db.Date from the tenant calendar day', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-21T10:30:00.000Z'));
    const { container } = wrap(<AddStudentDialog open onOpenChange={vi.fn()} />);
    const dates = container.querySelectorAll<HTMLInputElement>('input[type="date"]');
    expect(dates[1]?.value).toBe('2026-08-22');
  });

  it('renders nothing when open is false', () => {
    const { container } = wrap(<AddStudentDialog open={false} onOpenChange={vi.fn()} />);
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open is true', () => {
    wrap(<AddStudentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('renders Add New Student title', () => {
    wrap(<AddStudentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Add New Student')).toBeTruthy();
  });

  it('renders description text', () => {
    wrap(<AddStudentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Enter student information and guardian details')).toBeTruthy();
  });

  it('renders Student Information section heading', () => {
    wrap(<AddStudentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Student Information')).toBeTruthy();
  });

  it('renders Full Name label', () => {
    wrap(<AddStudentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Full Name')).toBeTruthy();
  });

  it('renders Admission Number label', () => {
    wrap(<AddStudentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Admission Number')).toBeTruthy();
  });

  it('renders Email label', () => {
    wrap(<AddStudentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getAllByText('Email (Optional)').length).toBeGreaterThan(0);
  });

  it('renders Guardian Information section', () => {
    wrap(<AddStudentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Guardian Information')).toBeTruthy();
  });

  it('renders Cancel button', () => {
    wrap(<AddStudentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('renders Add Student submit button', () => {
    wrap(<AddStudentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Add Student')).toBeTruthy();
  });

  it('renders Gender label', () => {
    wrap(<AddStudentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Gender')).toBeTruthy();
  });

  it('renders Date of Birth label', () => {
    wrap(<AddStudentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Date of Birth')).toBeTruthy();
  });

  it('renders Admission Date label', () => {
    wrap(<AddStudentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Admission Date')).toBeTruthy();
  });

  it('renders Class Enrollment section', () => {
    wrap(<AddStudentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Class Enrollment (Optional)')).toBeTruthy();
  });

  it('renders Academic Year option', () => {
    wrap(<AddStudentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('2025 (Current)')).toBeTruthy();
  });

  it('renders Class Section option', () => {
    wrap(<AddStudentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Form 1A')).toBeTruthy();
  });

  it('marks optional initial enrollment unavailable while prerequisites fail or are absent', () => {
    academicFx.sections.data = [];
    academicFx.sections.error = new Error('offline');
    const failed = wrap(<AddStudentDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText('Initial enrollment unavailable')).toBeTruthy();
    failed.unmount();

    academicFx.sections.error = null;
    wrap(<AddStudentDialog open onOpenChange={vi.fn()} />);
    expect(
      screen.getByText(/unavailable until academic years and class sections exist/i)
    ).toBeTruthy();
  });
});
