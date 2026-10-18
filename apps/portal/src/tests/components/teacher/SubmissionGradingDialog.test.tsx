import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useAssignments', () => ({ useAssignments: vi.fn() }));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => (open ? <div data-testid="dialog">{children}</div> : null),
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input {...props} />,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: any) => <textarea {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

import { GradeDialog, ReturnDialog } from '@/components/teacher/SubmissionGradingDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

const baseGradeProps = {
  open: true,
  onOpenChange: vi.fn(),
  selectedSubmission: null,
  totalPoints: 100,
  gradeScore: '0',
  onGradeScoreChange: vi.fn(),
  gradeGrade: '',
  onGradeGradeChange: vi.fn(),
  gradeFeedback: '',
  onGradeFeedbackChange: vi.fn(),
  onSubmit: vi.fn(),
  isPending: false,
};

const baseReturnProps = {
  open: true,
  onOpenChange: vi.fn(),
  selectedSubmission: null,
  returnFeedback: '',
  onReturnFeedbackChange: vi.fn(),
  onSubmit: vi.fn(),
  isPending: false,
};

describe('GradeDialog', () => {
  it('renders when open=true', () => {
    wrap(<GradeDialog {...baseGradeProps} />);
    expect(screen.getByText('Grade Submission')).toBeTruthy();
  });

  it('does not render when open=false', () => {
    wrap(<GradeDialog {...baseGradeProps} open={false} />);
    expect(screen.queryByText('Grade Submission')).toBeNull();
  });

  it('shows Save Grade button', () => {
    wrap(<GradeDialog {...baseGradeProps} />);
    expect(screen.getByText('Save Grade')).toBeTruthy();
  });

  it('shows Saving when isPending', () => {
    wrap(<GradeDialog {...baseGradeProps} isPending />);
    expect(screen.getByText('Saving...')).toBeTruthy();
  });

  it('shows Cancel button', () => {
    wrap(<GradeDialog {...baseGradeProps} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('shows score label with totalPoints', () => {
    wrap(<GradeDialog {...baseGradeProps} totalPoints={50} />);
    expect(screen.getByText(/out of 50/i)).toBeTruthy();
  });

  it('shows student name when submission provided', () => {
    const sub = { student: { profile: { full_name: 'Jane Doe' } } } as any;
    wrap(<GradeDialog {...baseGradeProps} selectedSubmission={sub} />);
    expect(screen.getByText('Jane Doe')).toBeTruthy();
  });

  it('preserves decimal score text and blocks more than two decimal places', () => {
    const onGradeScoreChange = vi.fn();
    const { rerender } = wrap(
      <GradeDialog {...baseGradeProps} gradeScore="42.5" onGradeScoreChange={onGradeScoreChange} />
    );
    const score = screen.getByLabelText(/Score \(out of 100\)/i) as HTMLInputElement;
    expect(score.value).toBe('42.5');
    fireEvent.change(score, { target: { value: '42.50' } });
    expect(onGradeScoreChange).toHaveBeenCalledWith('42.50');
    rerender(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <GradeDialog {...baseGradeProps} gradeScore="42.501" />
        </MemoryRouter>
      </QueryClientProvider>
    );
    expect(screen.getByText(/at most two decimal places/i)).toBeTruthy();
    expect(screen.getByText('Save Grade')).toBeDisabled();
  });
});

describe('ReturnDialog', () => {
  it('renders when open=true', () => {
    wrap(<ReturnDialog {...baseReturnProps} />);
    expect(screen.getByText('Return for Revision')).toBeTruthy();
  });

  it('does not render when open=false', () => {
    wrap(<ReturnDialog {...baseReturnProps} open={false} />);
    expect(screen.queryByText('Return for Revision')).toBeNull();
  });

  it('shows Return to Student button', () => {
    wrap(<ReturnDialog {...baseReturnProps} />);
    expect(screen.getByText('Return to Student')).toBeTruthy();
  });

  it('shows Returning when isPending', () => {
    wrap(<ReturnDialog {...baseReturnProps} isPending />);
    expect(screen.getByText('Returning...')).toBeTruthy();
  });

  it('shows Cancel button', () => {
    wrap(<ReturnDialog {...baseReturnProps} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });
});
