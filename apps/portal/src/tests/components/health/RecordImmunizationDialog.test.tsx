import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    isLoading: false,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

const recordImmunizationMock = vi.fn().mockResolvedValue({});
const immunizationStudents = vi.hoisted(() => ({
  data: [
    { id: 'stu-1', first_name: 'Ada', last_name: 'Obi', admission_number: 'ADM001' },
    { id: 'stu-2', first_name: 'Ben', last_name: 'Kim', admission_number: 'ADM002' },
  ] as any[],
  isLoading: false,
  error: null as Error | null,
  refetch: vi.fn(),
}));
vi.mock('@/hooks/queries/useAdvancedFeatures', () => ({
  useRecordClinicVisit: () => ({ mutateAsync: vi.fn().mockResolvedValue({}), isPending: false }),
  useRecordImmunization: () => ({ mutateAsync: recordImmunizationMock, isPending: false }),
}));

vi.mock('@/hooks/queries/useStudents', () => ({
  useStudents: () => immunizationStudents,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => <div>{title}<button onClick={retry}>Retry</button></div>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <select
      data-testid="student-select"
      value={value}
      onChange={(e) => onValueChange(e.target.value)}
    >
      <option value="" />
      {children}
    </select>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <>{children}</>,
  SelectValue: ({ placeholder }: any) => <>{placeholder}</>,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: any) => (
    <button onClick={onClick} disabled={disabled}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, type, ...props }: any) => (
    <input value={value ?? ''} onChange={onChange} placeholder={placeholder} type={type || 'text'} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, placeholder, rows }: any) => (
    <textarea value={value} onChange={onChange} placeholder={placeholder} rows={rows} />
  ),
}));

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);

describe('RecordImmunizationDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    immunizationStudents.data = [
      { id: 'stu-1', first_name: 'Ada', last_name: 'Obi', admission_number: 'ADM001' },
      { id: 'stu-2', first_name: 'Ben', last_name: 'Kim', admission_number: 'ADM002' },
    ];
    immunizationStudents.isLoading = false;
    immunizationStudents.error = null;
    immunizationStudents.refetch = vi.fn();
  });

  it('preserves Nairobi local calendar day after midnight', async () => {
    const previousTimezone = process.env.TZ;
    process.env.TZ = 'Africa/Nairobi';
    try {
      const { localCalendarDate } = await import('@/components/health/local-calendar-date');
      const afterMidnight = new Date(2026, 7, 18, 1, 15, 0);
      expect(afterMidnight.toISOString().slice(0, 10)).toBe('2026-08-17');
      expect(localCalendarDate(afterMidnight)).toBe('2026-08-18');
    } finally {
      process.env.TZ = previousTimezone;
    }
  });

  it('keeps an ordinary local daytime date unchanged', async () => {
    const { localCalendarDate } = await import('@/components/health/local-calendar-date');
    expect(localCalendarDate(new Date(2026, 7, 18, 12, 0, 0))).toBe('2026-08-18');
  });

  it('renders nothing when open=false', async () => {
    const { RecordImmunizationDialog } = await import('@/components/health/RecordImmunizationDialog');
    const { container } = render(
      <Wrapper>
        <RecordImmunizationDialog open={false} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open=true', async () => {
    const { RecordImmunizationDialog } = await import('@/components/health/RecordImmunizationDialog');
    render(
      <Wrapper>
        <RecordImmunizationDialog open={true} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    expect(screen.getByTestId('dialog')).toBeDefined();
    expect(screen.getByText('Record Immunization/Vaccination')).toBeDefined();
  });

  it('renders vaccine name and administration date fields', async () => {
    const { RecordImmunizationDialog } = await import('@/components/health/RecordImmunizationDialog');
    render(
      <Wrapper>
        <RecordImmunizationDialog open={true} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    expect(screen.getByText(/vaccine name/i)).toBeDefined();
    expect(screen.getByText(/administration date/i)).toBeDefined();
  });

  it('Record Immunization button disabled when vaccine_name empty', async () => {
    const { RecordImmunizationDialog } = await import('@/components/health/RecordImmunizationDialog');
    render(
      <Wrapper>
        <RecordImmunizationDialog open={true} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    const btn = screen.getByText('Record Immunization');
    expect((btn as HTMLButtonElement).disabled).toBe(true);
  });

  it('Record Immunization button stays disabled when only vaccine_name entered (no student)', async () => {
    const { RecordImmunizationDialog } = await import('@/components/health/RecordImmunizationDialog');
    render(
      <Wrapper>
        <RecordImmunizationDialog open={true} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    const vaccineInput = screen.getByPlaceholderText(/e\.g\., COVID-19/i);
    fireEvent.change(vaccineInput, { target: { value: 'COVID-19' } });
    const btn = screen.getByText('Record Immunization');
    expect((btn as HTMLButtonElement).disabled).toBe(true);
  });

  it('Record Immunization button enabled only after both student and vaccine_name set', async () => {
    const { RecordImmunizationDialog } = await import('@/components/health/RecordImmunizationDialog');
    render(
      <Wrapper>
        <RecordImmunizationDialog open={true} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    fireEvent.change(screen.getByPlaceholderText(/e\.g\., COVID-19/i), { target: { value: 'COVID-19' } });
    fireEvent.change(screen.getByTestId('student-select'), { target: { value: 'stu-1' } });
    const btn = screen.getByText('Record Immunization');
    expect((btn as HTMLButtonElement).disabled).toBe(false);
  });

  it('submits with selected student_id and omits empty optional fields', async () => {
    const { RecordImmunizationDialog } = await import('@/components/health/RecordImmunizationDialog');
    render(
      <Wrapper>
        <RecordImmunizationDialog open={true} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    fireEvent.change(screen.getByPlaceholderText(/e\.g\., COVID-19/i), { target: { value: 'COVID-19' } });
    fireEvent.change(screen.getByTestId('student-select'), { target: { value: 'stu-2' } });
    fireEvent.click(screen.getByText('Record Immunization'));

    expect(recordImmunizationMock).toHaveBeenCalledTimes(1);
    const payload = recordImmunizationMock.mock.calls[0][0];
    expect(payload.student_id).toBe('stu-2');
    expect(payload.vaccine_name).toBe('COVID-19');
    // empty optional strings must be omitted (undefined), not sent as '' — backend
    // @IsOptional() only skips null/undefined, '' would 400 against @IsDateString/@IsString.
    expect(payload.next_dose_date).toBeUndefined();
    expect(payload.vaccine_code).toBeUndefined();
    expect(payload.administered_by).toBeUndefined();
    expect(payload.clinic_facility).toBeUndefined();
    expect(payload.batch_number).toBeUndefined();
    expect(payload.side_effects).toBeUndefined();
    expect('next_dose_date' in payload).toBe(true);
    expect(payload.next_dose_date === '').toBe(false);
  });

  it('clamps dose_number to >=1 so a typed 0 never reaches the @Min(1) backend DTO', async () => {
    const { RecordImmunizationDialog } = await import('@/components/health/RecordImmunizationDialog');
    render(
      <Wrapper>
        <RecordImmunizationDialog open={true} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    const doseInput = document.querySelector('input[type="number"]') as HTMLInputElement;
    expect(doseInput).toBeTruthy();
    // type 0 -> clamped to 1
    fireEvent.change(doseInput, { target: { value: '0' } });
    expect(doseInput.value).toBe('1');
    // type a negative -> clamped to 1
    fireEvent.change(doseInput, { target: { value: '-5' } });
    expect(doseInput.value).toBe('1');
    // type over the @Max(20) ceiling -> clamped to 20
    fireEvent.change(doseInput, { target: { value: '99' } });
    expect(doseInput.value).toBe('20');

    fireEvent.change(screen.getByPlaceholderText(/e\.g\., COVID-19/i), { target: { value: 'BCG' } });
    fireEvent.change(screen.getByTestId('student-select'), { target: { value: 'stu-1' } });
    fireEvent.click(screen.getByText('Record Immunization'));
    expect(recordImmunizationMock).toHaveBeenCalledTimes(1);
    const payload = recordImmunizationMock.mock.calls[0][0];
    expect(payload.dose_number).toBe(20);
    expect(payload.dose_number).toBeGreaterThanOrEqual(1);
  });

  it('calls onOpenChange(false) when Cancel clicked', async () => {
    const { RecordImmunizationDialog } = await import('@/components/health/RecordImmunizationDialog');
    const onOpenChange = vi.fn();
    render(
      <Wrapper>
        <RecordImmunizationDialog open={true} onOpenChange={onOpenChange} />
      </Wrapper>
    );
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('renders batch number and side effects fields', async () => {
    const { RecordImmunizationDialog } = await import('@/components/health/RecordImmunizationDialog');
    render(
      <Wrapper>
        <RecordImmunizationDialog open={true} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    expect(screen.getByText(/batch number/i)).toBeDefined();
    expect(screen.getByText(/side effects/i)).toBeDefined();
  });

  it('renders description about documenting vaccination', async () => {
    const { RecordImmunizationDialog } = await import('@/components/health/RecordImmunizationDialog');
    render(
      <Wrapper>
        <RecordImmunizationDialog open={true} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    expect(screen.getByText(/document a student's vaccination/i)).toBeDefined();
  });

  it('blocks submission and retries when the student directory fails', async () => {
    immunizationStudents.data = [];
    immunizationStudents.error = new Error('directory unavailable');
    const { RecordImmunizationDialog } = await import('@/components/health/RecordImmunizationDialog');
    render(<Wrapper><RecordImmunizationDialog open onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByText('Student directory unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No students found')).toBeNull();
    expect(screen.getByText('Record Immunization')).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(immunizationStudents.refetch).toHaveBeenCalledTimes(1);
  });
});
