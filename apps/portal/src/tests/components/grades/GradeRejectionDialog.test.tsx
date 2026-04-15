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

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/api/grades', () => ({
  rejectAssessmentWithNotification: vi.fn().mockResolvedValue({}),
  updateAssessmentWorkflow: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialog-content" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialog-header" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialog-title" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialog-description" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialog-footer" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ id, value, onChange, placeholder, rows, required, ...props }: any) => (
    <textarea
      id={id}
      data-testid={`textarea-${id || 'field'}`}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      rows={rows}
      required={required}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alert-description" {...props}>{children}</div>,
}));

import { GradeRejectionDialog } from '@/components/grades/GradeRejectionDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('GradeRejectionDialog', () => {
  it('renders nothing when closed', () => {
    const { container } = wrap(
      <GradeRejectionDialog open={false} onClose={vi.fn()} assessmentId="a1" onReject={vi.fn()} />
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open', () => {
    wrap(<GradeRejectionDialog open={true} onClose={vi.fn()} assessmentId="a1" onReject={vi.fn()} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows Reject Grades title', () => {
    wrap(<GradeRejectionDialog open={true} onClose={vi.fn()} assessmentId="a1" onReject={vi.fn()} />);
    expect(screen.getAllByText('Reject Grades').length).toBeGreaterThan(0);
  });

  it('shows description about notifying teacher', () => {
    wrap(<GradeRejectionDialog open={true} onClose={vi.fn()} assessmentId="a1" onReject={vi.fn()} />);
    expect(screen.getByText(/Rejecting these grades will notify the teacher/)).toBeTruthy();
  });

  it('renders alert with info text', () => {
    wrap(<GradeRejectionDialog open={true} onClose={vi.fn()} assessmentId="a1" onReject={vi.fn()} />);
    expect(screen.getByTestId('alert')).toBeTruthy();
  });

  it('shows Reason for Rejection label', () => {
    wrap(<GradeRejectionDialog open={true} onClose={vi.fn()} assessmentId="a1" onReject={vi.fn()} />);
    expect(screen.getByText(/Reason for Rejection/)).toBeTruthy();
  });

  it('renders reason textarea', () => {
    wrap(<GradeRejectionDialog open={true} onClose={vi.fn()} assessmentId="a1" onReject={vi.fn()} />);
    expect(screen.getByTestId('textarea-reason')).toBeTruthy();
  });

  it('renders Cancel button', () => {
    wrap(<GradeRejectionDialog open={true} onClose={vi.fn()} assessmentId="a1" onReject={vi.fn()} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('renders Reject Grades button', () => {
    wrap(<GradeRejectionDialog open={true} onClose={vi.fn()} assessmentId="a1" onReject={vi.fn()} />);
    const btns = screen.getAllByText('Reject Grades');
    const btn = btns.find(el => el.closest('button'));
    expect(btn).toBeTruthy();
  });

  it('Reject Grades button is disabled when reason is empty', () => {
    wrap(<GradeRejectionDialog open={true} onClose={vi.fn()} assessmentId="a1" onReject={vi.fn()} />);
    const btns = screen.getAllByText('Reject Grades');
    const btn = btns.find(el => el.closest('button'))?.closest('button') as HTMLButtonElement;
    expect(btn?.disabled).toBe(true);
  });

  it('enables Reject Grades button when reason is entered', () => {
    wrap(<GradeRejectionDialog open={true} onClose={vi.fn()} assessmentId="a1" onReject={vi.fn()} />);
    const textarea = screen.getByTestId('textarea-reason');
    fireEvent.change(textarea, { target: { value: 'Incorrect grading scale' } });
    const btns = screen.getAllByText('Reject Grades');
    const btn = btns.find(el => el.closest('button'))?.closest('button') as HTMLButtonElement;
    expect(btn?.disabled).toBe(false);
  });

  it('calls onClose when Cancel clicked', () => {
    const onClose = vi.fn();
    wrap(<GradeRejectionDialog open={true} onClose={onClose} assessmentId="a1" onReject={vi.fn()} />);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onClose).toHaveBeenCalled();
  });

  it('shows helper text about notification', () => {
    wrap(<GradeRejectionDialog open={true} onClose={vi.fn()} assessmentId="a1" onReject={vi.fn()} />);
    expect(screen.getByText(/This reason will be sent to the teacher/)).toBeTruthy();
  });

  it('Reject button has destructive variant', () => {
    wrap(<GradeRejectionDialog open={true} onClose={vi.fn()} assessmentId="a1" onReject={vi.fn()} />);
    const btns = screen.getAllByText('Reject Grades');
    const btn = btns.find(el => el.closest('button'))?.closest('button');
    expect(btn?.getAttribute('data-variant')).toBe('destructive');
  });
});
