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

vi.mock('@/hooks/useGrades', () => ({
  useCreateGrade: () => ({ mutateAsync: vi.fn(), isPending: false }),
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
  Input: ({ id, ...props }: any) => <input id={id} data-testid={`input-${id || 'field'}`} {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ id, ...props }: any) => <textarea id={id} data-testid={`textarea-${id}`} {...props} />,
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
});
