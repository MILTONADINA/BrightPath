import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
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

const mutateAsync = vi.fn().mockResolvedValue({ id: 'g1' });
vi.mock('@/hooks/useGrades', () => ({
  useUpsertGrade: () => ({ mutateAsync, isPending: false }),
  useGrades: () => ({ data: [], isLoading: false }),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogFooter: ({ children }: any) => <div data-testid="dialog-footer">{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, type, disabled, ...props }: any) => (
    <button onClick={onClick} type={type} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  // forwardRef so react-hook-form's register() ref attaches to the real DOM node and
  // values reach the zod resolver on submit (a plain fn component drops the ref).
  Input: React.forwardRef(({ id, ...props }: any, ref: any) => (
    <input ref={ref} id={id} data-testid={`input-${id || 'field'}`} {...props} />
  )),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: React.forwardRef(({ id, ...props }: any, ref: any) => (
    <textarea ref={ref} id={id} data-testid={`textarea-${id}`} {...props} />
  )),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange, value }: any) => (
    <div data-testid="select">
      <select value={value || ''} onChange={e => onValueChange?.(e.target.value)}>{children}</select>
    </div>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <>{children}</>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

import { AddGradeDialog } from '@/components/grades/AddGradeDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AddGradeDialog', () => {
  beforeEach(() => {
    mutateAsync.mockClear();
  });

  it('renders nothing when closed', () => {
    const { container } = wrap(
      <AddGradeDialog open={false} onOpenChange={vi.fn()} />
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open', () => {
    wrap(<AddGradeDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows Add Grade title', () => {
    wrap(<AddGradeDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getAllByText('Add Grade').length).toBeGreaterThan(0);
  });

  it('renders assessment type select', () => {
    wrap(<AddGradeDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Assessment Type *')).toBeTruthy();
  });

  it('renders assessment name input', () => {
    wrap(<AddGradeDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('input-assessment_name')).toBeTruthy();
  });

  it('renders score input', () => {
    wrap(<AddGradeDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('input-score')).toBeTruthy();
  });

  it('renders max score input', () => {
    wrap(<AddGradeDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('input-max_score')).toBeTruthy();
  });

  it('renders weight input', () => {
    wrap(<AddGradeDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('input-weight')).toBeTruthy();
  });

  it('renders grade letter input', () => {
    wrap(<AddGradeDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('input-grade_letter')).toBeTruthy();
  });

  it('renders date assessed input', () => {
    wrap(<AddGradeDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('input-date_assessed')).toBeTruthy();
  });

  it('renders remarks textarea', () => {
    wrap(<AddGradeDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('textarea-remarks')).toBeTruthy();
  });

  it('calls onOpenChange(false) when Cancel clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<AddGradeDialog open={true} onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('renders Add Grade submit button', () => {
    wrap(<AddGradeDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: /add grade/i })).toBeTruthy();
  });

  it('accepts and passes through studentId prop', () => {
    const { container } = wrap(
      <AddGradeDialog open={true} onOpenChange={vi.fn()} studentId="stu-123" subjectId="sub-456" />
    );
    expect(container).toBeTruthy();
  });

  it('renders assessment type options', () => {
    wrap(<AddGradeDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Homework')).toBeTruthy();
    expect(screen.getByText('Quiz')).toBeTruthy();
    expect(screen.getByText('Exam')).toBeTruthy();
  });

  const UUID_A = '11111111-1111-4111-8111-111111111111';
  const UUID_B = '22222222-2222-4222-8222-222222222222';
  const UUID_C = '33333333-3333-4333-8333-333333333333';
  const UUID_D = '44444444-4444-4444-8444-444444444444';
  const UUID_E = '55555555-5555-4555-8555-555555555555';

  it('maps form fields to the EnterGradeInput contract and drops UI-only fields on submit', async () => {
    const onOpenChange = vi.fn();
    wrap(
      <AddGradeDialog
        open={true}
        onOpenChange={onOpenChange}
        studentId={UUID_A}
        subjectId={UUID_B}
        classId={UUID_C}
        termId={UUID_D}
        assessmentId={UUID_E}
      />,
    );

    fireEvent.change(screen.getByTestId('select').querySelector('select')!, {
      target: { value: 'quiz' },
    });
    fireEvent.change(screen.getByTestId('input-assessment_name'), {
      target: { value: 'Quiz 1' },
    });
    fireEvent.change(screen.getByTestId('input-score'), { target: { value: '85' } });
    fireEvent.change(screen.getByTestId('input-max_score'), { target: { value: '100' } });
    fireEvent.change(screen.getByTestId('input-grade_letter'), { target: { value: 'A' } });
    fireEvent.change(screen.getByTestId('textarea-remarks'), {
      target: { value: 'Great work' },
    });

    fireEvent.click(screen.getByRole('button', { name: /add grade/i }));

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));

    const payload = mutateAsync.mock.calls[0][0];
    expect(payload).toEqual({
      student_id: UUID_A,
      subject_id: UUID_B,
      assessment_id: UUID_E,
      class_id: UUID_C,
      term_id: UUID_D,
      marks_obtained: 85,
      max_marks: 100,
      letter_grade: 'A',
      remarks: 'Great work',
    });
    // UI-only fields must never reach the backend (ValidationPipe forbidNonWhitelisted).
    expect(payload).not.toHaveProperty('assessment_type');
    expect(payload).not.toHaveProperty('assessment_name');
    expect(payload).not.toHaveProperty('weight');
    expect(payload).not.toHaveProperty('date_assessed');
    expect(payload).not.toHaveProperty('score');
    expect(payload).not.toHaveProperty('max_score');
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it('does not submit when the required assessment FK is missing', async () => {
    wrap(
      <AddGradeDialog
        open={true}
        onOpenChange={vi.fn()}
        studentId={UUID_A}
        subjectId={UUID_B}
        classId={UUID_C}
        termId={UUID_D}
      />,
    );

    // Fill every field the zod schema requires so validation passes — the only thing
    // missing is the assessment FK, which the submit guard must catch.
    fireEvent.change(screen.getByTestId('select').querySelector('select')!, {
      target: { value: 'quiz' },
    });
    fireEvent.change(screen.getByTestId('input-assessment_name'), {
      target: { value: 'Quiz 1' },
    });
    fireEvent.change(screen.getByTestId('input-score'), { target: { value: '85' } });
    fireEvent.change(screen.getByTestId('input-max_score'), { target: { value: '100' } });

    fireEvent.click(screen.getByRole('button', { name: /add grade/i }));

    await new Promise((r) => setTimeout(r, 50));
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it('sends the base_version the host read when the grade already exists (BP-GRADE-DRAFT-001)', async () => {
    const READ_AT = '2026-11-09T10:00:00.000Z';
    wrap(
      <AddGradeDialog
        open={true}
        onOpenChange={vi.fn()}
        studentId={UUID_A}
        subjectId={UUID_B}
        classId={UUID_C}
        termId={UUID_D}
        assessmentId={UUID_E}
        baseVersion={READ_AT}
      />,
    );

    fireEvent.change(screen.getByTestId('select').querySelector('select')!, {
      target: { value: 'quiz' },
    });
    fireEvent.change(screen.getByTestId('input-assessment_name'), { target: { value: 'Quiz 1' } });
    fireEvent.change(screen.getByTestId('input-score'), { target: { value: '70' } });
    fireEvent.change(screen.getByTestId('input-max_score'), { target: { value: '100' } });
    fireEvent.click(screen.getByRole('button', { name: /add grade/i }));

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    expect(mutateAsync.mock.calls[0][0]).toMatchObject({ base_version: READ_AT, marks_obtained: 70 });
  });

  it('sends no base_version on a first entry when the host read no saved grade', async () => {
    wrap(
      <AddGradeDialog
        open={true}
        onOpenChange={vi.fn()}
        studentId={UUID_A}
        subjectId={UUID_B}
        classId={UUID_C}
        termId={UUID_D}
        assessmentId={UUID_E}
      />,
    );

    fireEvent.change(screen.getByTestId('select').querySelector('select')!, {
      target: { value: 'quiz' },
    });
    fireEvent.change(screen.getByTestId('input-assessment_name'), { target: { value: 'Quiz 1' } });
    fireEvent.change(screen.getByTestId('input-score'), { target: { value: '70' } });
    fireEvent.change(screen.getByTestId('input-max_score'), { target: { value: '100' } });
    fireEvent.click(screen.getByRole('button', { name: /add grade/i }));

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    expect(mutateAsync.mock.calls[0][0]).not.toHaveProperty('base_version');
  });
});
