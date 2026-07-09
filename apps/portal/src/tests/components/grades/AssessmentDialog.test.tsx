import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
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

const { createSpy, updateSpy } = vi.hoisted(() => ({
  createSpy: vi.fn(),
  updateSpy: vi.fn(),
}));

vi.mock('@/hooks/useGrades', () => ({
  useCreateAssessment: () => ({ mutateAsync: createSpy, isPending: false }),
  useUpdateAssessment: () => ({ mutateAsync: updateSpy, isPending: false }),
}));

vi.mock('@/hooks/useAcademicData', () => ({
  useClassSections: () => ({ data: [{ id: 'cls-1', name: 'Form 1A' }] }),
  useTerms: () => ({ data: [{ id: 'term-1', name: 'Term 1', is_current: true }] }),
  useCourses: () => ({ data: [{ id: 'crs-1', code: 'MTH101', name: 'Mathematics' }] }),
}));

vi.mock('@/lib/constants/grades', () => ({
  ASSESSMENT_TYPES: [
    { value: 'exam', label: 'Exam' },
    { value: 'cat', label: 'CAT' },
    { value: 'quiz', label: 'Quiz' },
  ],
  ASSESSMENT_STATUS: { DRAFT: 'draft', SUBMITTED: 'submitted', VERIFIED: 'verified', RELEASED: 'released' },
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div data-testid="dialog-footer">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, type, onClick, disabled, ...props }: any) => (
    <button type={type} onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, ...props }: any) => (
    <input id={id} data-testid={`input-${id}`} value={value} onChange={onChange} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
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
  SelectValue: ({ placeholder }: any) => <span>{placeholder || ''}</span>,
}));

// Mock AssessmentMarksFields as a child component
vi.mock('@/components/grades/AssessmentMarksFields', () => ({
  AssessmentMarksFields: ({ date, totalMarks, passingMarks, onDateChange, onTotalMarksChange, onPassingMarksChange }: any) => (
    <div data-testid="assessment-marks-fields">
      <input data-testid="input-date" type="date" value={date} onChange={e => onDateChange(e.target.value)} />
      <input data-testid="input-total_marks" type="number" value={totalMarks} onChange={e => onTotalMarksChange(Number(e.target.value))} />
      <input data-testid="input-passing_marks" type="number" value={passingMarks} onChange={e => onPassingMarksChange(Number(e.target.value))} />
    </div>
  ),
}));

import { CreateAssessmentDialog } from '@/components/grades/AssessmentDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const baseAssessment = {
  id: 'assess-1',
  name: 'Midterm Exam',
  status: 'draft',
  class_id: 'cls-1',
  course_id: 'crs-1',
  term_id: 'term-1',
  assessment_type: 'exam',
  date: '2026-03-01',
  total_marks: 100,
  passing_marks: 40,
  tenant_id: 't-1',
  created_at: '2026-01-01',
};

describe('CreateAssessmentDialog', () => {
  it('renders nothing when closed', () => {
    const { container } = wrap(<CreateAssessmentDialog open={false} onOpenChange={vi.fn()} />);
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open', () => {
    wrap(<CreateAssessmentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows Create Assessment title when no assessment passed', () => {
    wrap(<CreateAssessmentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getAllByText(/Create Assessment/).length).toBeGreaterThan(0);
  });

  it('shows Edit Assessment title when assessment passed', () => {
    wrap(<CreateAssessmentDialog open={true} onOpenChange={vi.fn()} assessment={baseAssessment as any} />);
    expect(screen.getByText('Edit Assessment')).toBeTruthy();
  });

  it('shows Create description when no assessment', () => {
    wrap(<CreateAssessmentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText(/Create a new exam, test, or assignment/)).toBeTruthy();
  });

  it('shows Update description when editing', () => {
    wrap(<CreateAssessmentDialog open={true} onOpenChange={vi.fn()} assessment={baseAssessment as any} />);
    expect(screen.getByText(/Update the assessment details/)).toBeTruthy();
  });

  it('renders class section label', () => {
    wrap(<CreateAssessmentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Class Section *')).toBeTruthy();
  });

  it('renders term label', () => {
    wrap(<CreateAssessmentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Term *')).toBeTruthy();
  });

  it('renders assessment type label', () => {
    wrap(<CreateAssessmentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Type *')).toBeTruthy();
  });

  it('renders assessment name input', () => {
    wrap(<CreateAssessmentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('input-name')).toBeTruthy();
  });

  it('renders marks fields', () => {
    wrap(<CreateAssessmentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('assessment-marks-fields')).toBeTruthy();
  });

  it('renders class section options from hook', () => {
    wrap(<CreateAssessmentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Form 1A')).toBeTruthy();
  });

  it('renders course options from hook', () => {
    wrap(<CreateAssessmentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText(/MTH101.*Mathematics/)).toBeTruthy();
  });

  it('renders term options from hook', () => {
    wrap(<CreateAssessmentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText(/Term 1.*(Current)/)).toBeTruthy();
  });

  it('calls onOpenChange(false) when Cancel clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<CreateAssessmentDialog open={true} onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('renders Create Assessment submit button', () => {
    wrap(<CreateAssessmentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: /create assessment/i })).toBeTruthy();
  });

  it('renders Update Assessment submit button when editing', () => {
    wrap(<CreateAssessmentDialog open={true} onOpenChange={vi.fn()} assessment={baseAssessment as any} />);
    expect(screen.getByRole('button', { name: /update assessment/i })).toBeTruthy();
  });

  it('prefills name when editing', () => {
    wrap(<CreateAssessmentDialog open={true} onOpenChange={vi.fn()} assessment={baseAssessment as any} />);
    const input = screen.getByTestId('input-name') as HTMLInputElement;
    expect(input.value).toBe('Midterm Exam');
  });

  it('omits status on edit so a published assessment is not silently reverted to draft', async () => {
    updateSpy.mockClear();
    const { container } = wrap(
      <CreateAssessmentDialog open={true} onOpenChange={vi.fn()} assessment={baseAssessment as any} />,
    );
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);
    await Promise.resolve();
    expect(updateSpy).toHaveBeenCalledTimes(1);
    const payload = updateSpy.mock.calls[0][0] as {
      id: string;
      data: Record<string, unknown>;
    };
    expect(payload.id).toBe('assess-1');
    // The edit payload must NOT carry a status — else the backend transitions
    // published → draft on a plain name/marks edit.
    expect(payload.data.status).toBeUndefined();
  });

  it('stamps DRAFT status only on create', async () => {
    createSpy.mockClear();
    const { container } = wrap(
      <CreateAssessmentDialog open={true} onOpenChange={vi.fn()} />,
    );
    const nameInput = screen.getByTestId('input-name') as HTMLInputElement;
    fireEvent.change(nameInput, { target: { value: 'New Quiz' } });
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);
    await Promise.resolve();
    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(
      (createSpy.mock.calls[0][0] as { status?: string }).status,
    ).toBe('draft');
  });
});
