import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

const createStudent = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useStudents', () => ({
  useCreateStudent: () => ({ mutateAsync: createStudent, isPending: false }),
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Pacific/Kiritimati' }, isLoading: false }),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} type={type} {...props}>{children}</button>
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

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, type, ...props }: any) => (
    <input data-testid={`input-${id}`} id={id} value={value} onChange={onChange} type={type} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ id, value, onChange, placeholder, ...props }: any) => (
    <textarea data-testid={`textarea-${id}`} id={id} value={value} onChange={onChange} placeholder={placeholder} {...props} />
  ),
}));

// StudentDialog is actually AddStudentDialog exported as default or named
import { AddStudentDialog } from '@/components/students/StudentDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('StudentDialog (AddStudentDialog)', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it('defaults admission @db.Date from the tenant calendar day', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-21T10:30:00.000Z'));
    wrap(<AddStudentDialog open onOpenChange={vi.fn()} />);
    expect((screen.getByTestId('input-admission_date') as HTMLInputElement).value)
      .toBe('2026-08-22');
  });

  it('renders when open=true', () => {
    wrap(<AddStudentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('does not render when open=false', () => {
    wrap(<AddStudentDialog open={false} onOpenChange={vi.fn()} />);
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('renders Add New Student title', () => {
    wrap(<AddStudentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Add New Student')).toBeTruthy();
  });

  it('shows description text', () => {
    wrap(<AddStudentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText(/Enter the student's information/)).toBeTruthy();
  });

  it('shows Student Information section heading', () => {
    wrap(<AddStudentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Student Information')).toBeTruthy();
  });

  it('shows Guardian Information section heading', () => {
    wrap(<AddStudentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Guardian Information')).toBeTruthy();
  });

  it('renders Full Name input', () => {
    wrap(<AddStudentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('input-full_name')).toBeTruthy();
  });

  it('renders Admission Number input', () => {
    wrap(<AddStudentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('input-admission_number')).toBeTruthy();
  });

  it('renders Email input', () => {
    wrap(<AddStudentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('input-email')).toBeTruthy();
  });

  it('renders guardian name input', () => {
    wrap(<AddStudentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('input-guardian_name')).toBeTruthy();
  });

  it('renders Medical Information textarea', () => {
    wrap(<AddStudentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('textarea-medical_info')).toBeTruthy();
  });

  it('renders Cancel button', () => {
    wrap(<AddStudentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('renders Create Student button', () => {
    wrap(<AddStudentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Create Student')).toBeTruthy();
  });

  it('renders gender select', () => {
    wrap(<AddStudentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Male')).toBeTruthy();
  });

  it.each([['Female', 'female'], ['Other', 'other']])(
    'preserves %s from the real select through the student request mapper', async (label, gender) => {
      const { container } = wrap(<AddStudentDialog open onOpenChange={vi.fn()} />);
      fireEvent.change(screen.getByTestId('input-full_name'), { target: { value: 'Amina Adina' } });
      fireEvent.change(screen.getByTestId('input-admission_number'), { target: { value: 'ADM-001' } });
      fireEvent.change(screen.getByTestId('input-email'), { target: { value: 'amina@example.invalid' } });
      fireEvent.change(screen.getByTestId('input-date_of_birth'), { target: { value: '2012-01-01' } });
      fireEvent.mouseDown(screen.getAllByRole('combobox')[0]);
      fireEvent.click(await screen.findByRole('option', { name: label }));
      expect(screen.getAllByRole('combobox')[0].textContent).toBe(label);
      fireEvent.submit(container.querySelector('form')!);
      await waitFor(() => expect(createStudent).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
        first_name: 'Amina', last_name: 'Adina', gender,
      })));
    },
  );
});
