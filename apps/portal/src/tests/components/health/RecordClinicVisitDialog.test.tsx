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

const mockMutateAsync = vi.fn().mockResolvedValue({});
const visitStudents = vi.hoisted(() => ({
  data: [
    { id: 'stu-1', first_name: 'Ada', last_name: 'Obi', admission_number: 'ADM-1' },
    { id: 'stu-2', first_name: 'Ben', last_name: 'Kofi', admission_number: 'ADM-2' },
  ] as any[],
  isLoading: false,
  error: null as Error | null,
  refetch: vi.fn(),
}));
vi.mock('@/hooks/queries/useAdvancedFeatures', () => ({
  useRecordClinicVisit: () => ({ mutateAsync: mockMutateAsync, isPending: false }),
  useRecordImmunization: () => ({ mutateAsync: vi.fn().mockResolvedValue({}), isPending: false }),
}));

vi.mock('@/hooks/useStudents', () => ({
  useStudents: () => visitStudents,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => <div>{title}<button onClick={retry}>Retry</button></div>,
}));

// Minimal Select mock: a native <select> wired to onValueChange so tests can
// pick a student_id and exercise the submit gate.
vi.mock('@/components/ui/select', () => ({
  Select: ({ value, onValueChange, children }: any) => (
    <select
      data-testid="student-select"
      value={value}
      onChange={(e) => onValueChange(e.target.value)}
    >
      <option value="" />
      {children}
    </select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value, disabled }: any) => (
    <option value={value} disabled={disabled}>{children}</option>
  ),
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
    <input value={value} onChange={onChange} placeholder={placeholder} type={type || 'text'} {...props} />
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

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ id, checked, onCheckedChange }: any) => (
    <input type="checkbox" id={id} checked={checked} onChange={(e) => onCheckedChange(e.target.checked)} />
  ),
}));

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);

describe('RecordClinicVisitDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    visitStudents.data = [
      { id: 'stu-1', first_name: 'Ada', last_name: 'Obi', admission_number: 'ADM-1' },
      { id: 'stu-2', first_name: 'Ben', last_name: 'Kofi', admission_number: 'ADM-2' },
    ];
    visitStudents.isLoading = false;
    visitStudents.error = null;
    visitStudents.refetch = vi.fn();
  });

  it('renders nothing when open=false', async () => {
    const { RecordClinicVisitDialog } = await import('@/components/health/RecordClinicVisitDialog');
    const { container } = render(
      <Wrapper>
        <RecordClinicVisitDialog open={false} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open=true', async () => {
    const { RecordClinicVisitDialog } = await import('@/components/health/RecordClinicVisitDialog');
    render(
      <Wrapper>
        <RecordClinicVisitDialog open={true} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    expect(screen.getByTestId('dialog')).toBeDefined();
    expect(screen.getByText('Record Clinic Visit')).toBeDefined();
  });

  it('renders form fields', async () => {
    const { RecordClinicVisitDialog } = await import('@/components/health/RecordClinicVisitDialog');
    render(
      <Wrapper>
        <RecordClinicVisitDialog open={true} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    expect(screen.getByText(/complaint/i)).toBeDefined();
    expect(screen.getByText(/temperature/i)).toBeDefined();
    expect(screen.getByText(/blood pressure/i)).toBeDefined();
  });

  it('Record Visit button is disabled when complaint is empty', async () => {
    const { RecordClinicVisitDialog } = await import('@/components/health/RecordClinicVisitDialog');
    render(
      <Wrapper>
        <RecordClinicVisitDialog open={true} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    const submitBtn = screen.getByText('Record Visit');
    expect((submitBtn as HTMLButtonElement).disabled).toBe(true);
  });

  it('Record Visit button stays disabled with complaint but no student selected', async () => {
    const { RecordClinicVisitDialog } = await import('@/components/health/RecordClinicVisitDialog');
    render(
      <Wrapper>
        <RecordClinicVisitDialog open={true} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    const textareas = screen.getAllByPlaceholderText(/what is the student complaining about/i);
    fireEvent.change(textareas[0], { target: { value: 'Headache' } });
    const submitBtn = screen.getByText('Record Visit');
    // complaint alone is no longer enough — a valid student_id is required.
    expect((submitBtn as HTMLButtonElement).disabled).toBe(true);
  });

  it('Record Visit button enabled once a student and complaint are set', async () => {
    const { RecordClinicVisitDialog } = await import('@/components/health/RecordClinicVisitDialog');
    render(
      <Wrapper>
        <RecordClinicVisitDialog open={true} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    fireEvent.change(screen.getByTestId('student-select'), { target: { value: 'stu-1' } });
    const textareas = screen.getAllByPlaceholderText(/what is the student complaining about/i);
    fireEvent.change(textareas[0], { target: { value: 'Headache' } });
    const submitBtn = screen.getByText('Record Visit');
    expect((submitBtn as HTMLButtonElement).disabled).toBe(false);
  });

  it('submits the student and omits the server-derived attended_by identity', async () => {
    const { RecordClinicVisitDialog } = await import('@/components/health/RecordClinicVisitDialog');
    render(
      <Wrapper>
        <RecordClinicVisitDialog open={true} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    fireEvent.change(screen.getByTestId('student-select'), { target: { value: 'stu-2' } });
    const textareas = screen.getAllByPlaceholderText(/what is the student complaining about/i);
    fireEvent.change(textareas[0], { target: { value: 'Fever' } });
    fireEvent.click(screen.getByText('Record Visit'));
    expect(mockMutateAsync).toHaveBeenCalledTimes(1);
    const payload = mockMutateAsync.mock.calls[0][0];
    expect(payload.student_id).toBe('stu-2');
    expect(payload.complaint).toBe('Fever');
    expect(payload).not.toHaveProperty('attended_by');
  });

  it('calls onOpenChange(false) when Cancel is clicked', async () => {
    const { RecordClinicVisitDialog } = await import('@/components/health/RecordClinicVisitDialog');
    const onOpenChange = vi.fn();
    render(
      <Wrapper>
        <RecordClinicVisitDialog open={true} onOpenChange={onOpenChange} />
      </Wrapper>
    );
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('renders student returned to class checkbox', async () => {
    const { RecordClinicVisitDialog } = await import('@/components/health/RecordClinicVisitDialog');
    render(
      <Wrapper>
        <RecordClinicVisitDialog open={true} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    expect(screen.getByText(/student returned to class/i)).toBeDefined();
  });

  it('blocks submission and retries when the student directory fails', async () => {
    visitStudents.data = [];
    visitStudents.error = new Error('directory unavailable');
    const { RecordClinicVisitDialog } = await import('@/components/health/RecordClinicVisitDialog');
    render(<Wrapper><RecordClinicVisitDialog open onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByText('Student directory unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No students found')).toBeNull();
    expect(screen.getByText('Record Visit')).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(visitStudents.refetch).toHaveBeenCalledTimes(1);
  });
});
